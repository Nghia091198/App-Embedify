import {
  MS_PER_DAY,
  PLAN_LIMITS,
  PLAN_PRICE_VND,
  PlanId,
  PlanStatus,
  TRIAL_DAYS,
  TRIAL_ENDING_DAYS,
} from '../../shared/constants/plans.js';
import type { PlanLimits } from '../../shared/types/plan.js';
import { getShopSubscription, type ShopSubscriptionRow } from '../db/shopSubscriptions.js';
import { getOrCreateTrialStart } from '../db/shopTrials.js';
import { logger } from '../lib/logger.js';
import { isBillingWhitelisted } from './billingWhitelist.js';
import { getBillingConfig } from './config.js';

export interface Entitlements {
  enforced: boolean;
  plan: PlanId | null;
  status: PlanStatus;
  trialStartedAt: string | null;
  expiresAt: string | null;
  daysLeft: number | null;
  trialEnding: boolean;
  canEdit: boolean;
  limits: PlanLimits | null;
}

const SubscriptionStatus = {
  Active: 'active',
  Pending: 'pending',
  Cancelled: 'cancelled',
  Canceled: 'canceled',
  Expired: 'expired',
} as const;

const UNENFORCED: Entitlements = {
  enforced: false,
  plan: null,
  status: PlanStatus.Unlimited,
  trialStartedAt: null,
  expiresAt: null,
  daysLeft: null,
  trialEnding: false,
  canEdit: true,
  limits: null,
};

export const BILLING_OFF_ENTITLEMENTS: Readonly<Entitlements> = UNENFORCED;
export const WHITELISTED_ENTITLEMENTS: Readonly<Entitlements> = { ...UNENFORCED, plan: PlanId.Paid };

export function isBillingEnabled(): boolean {
  return getBillingConfig().enabled;
}

function daysUntil(end: Date, now: Date): number {
  return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / MS_PER_DAY));
}

function parseDate(value: string | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function subscriptionPrice(raw: unknown): number {
  if (typeof raw !== 'object' || raw === null) return Number.NaN;
  const payload = raw as { price?: unknown; app_subscription?: { price?: unknown } | null };
  return Number(payload.price ?? payload.app_subscription?.price);
}

function warnIfPriceMismatch(price: number): void {
  if (price === PLAN_PRICE_VND) return;
  logger.warn('subscription price does not match plan price, treated as paid', { price: Number.isFinite(price) ? price : null });
}

function paidEntitlements(status: PlanStatus, expiresAt: Date | null, now: Date): Entitlements {
  return {
    enforced: true,
    plan: PlanId.Paid,
    status,
    trialStartedAt: null,
    expiresAt: expiresAt ? expiresAt.toISOString() : null,
    daysLeft: expiresAt && status === PlanStatus.Active ? daysUntil(expiresAt, now) : null,
    trialEnding: false,
    canEdit: status === PlanStatus.Active,
    limits: PLAN_LIMITS,
  };
}

function resolveSubscription(subscription: ShopSubscriptionRow, now: Date): Entitlements | null {
  const status = subscription.status.trim().toLowerCase();
  if (status === SubscriptionStatus.Pending) return null;

  warnIfPriceMismatch(subscriptionPrice(subscription.raw_payload));
  const expiresAt = parseDate(subscription.expires_at);

  switch (status) {
    case SubscriptionStatus.Active: {
      const expired = expiresAt !== null && expiresAt.getTime() <= now.getTime();
      return paidEntitlements(expired ? PlanStatus.PlanEnded : PlanStatus.Active, expiresAt, now);
    }
    case SubscriptionStatus.Cancelled:
    case SubscriptionStatus.Canceled:
    case SubscriptionStatus.Expired:
      return paidEntitlements(PlanStatus.PlanEnded, expiresAt, now);
    default:
      logger.warn('unknown subscription status, treated as payment_failed', { status });
      return paidEntitlements(PlanStatus.PaymentFailed, expiresAt, now);
  }
}

function resolveTrial(trialStartedAt: Date, now: Date): Entitlements {
  const end = new Date(trialStartedAt.getTime() + TRIAL_DAYS * MS_PER_DAY);
  const running = end.getTime() > now.getTime();
  const daysLeft = daysUntil(end, now);
  return {
    enforced: true,
    plan: PlanId.Trial,
    status: running ? PlanStatus.Trialing : PlanStatus.TrialEnded,
    trialStartedAt: trialStartedAt.toISOString(),
    expiresAt: end.toISOString(),
    daysLeft,
    trialEnding: running && daysLeft <= TRIAL_ENDING_DAYS,
    canEdit: running,
    limits: PLAN_LIMITS,
  };
}

export interface ResolveEntitlementsInput {
  subscription: ShopSubscriptionRow | null;
  trialStartedAt: Date;
  now: Date;
}

export function resolveEntitlements({ subscription, trialStartedAt, now }: ResolveEntitlementsInput): Entitlements {
  return (subscription ? resolveSubscription(subscription, now) : null) ?? resolveTrial(trialStartedAt, now);
}

export async function getEntitlements(orgId: string, now: Date = new Date()): Promise<Entitlements> {
  if (!isBillingEnabled()) return BILLING_OFF_ENTITLEMENTS;
  if (isBillingWhitelisted(orgId)) return WHITELISTED_ENTITLEMENTS;
  const subscription = await getShopSubscription(orgId);
  const fromSubscription = subscription ? resolveSubscription(subscription, now) : null;
  if (fromSubscription) return fromSubscription;
  return resolveTrial(await getOrCreateTrialStart(orgId), now);
}
