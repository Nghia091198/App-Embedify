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
import { getShopInstall, type ShopInstallRow } from '../db/shopInstalls.js';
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

export interface BillingOverrides {
  lockedAt: Date | null;
  trialEndsOverride: Date | null;
  comped: boolean;
}

export const NO_BILLING_OVERRIDES: Readonly<BillingOverrides> = { lockedAt: null, trialEndsOverride: null, comped: false };

export function overridesFromInstall(install: ShopInstallRow | null): BillingOverrides {
  if (!install) return NO_BILLING_OVERRIDES;
  return {
    lockedAt: parseDate(install.locked_at),
    trialEndsOverride: parseDate(install.trial_ends_override),
    comped: install.comped,
  };
}

const LOCKED_ENTITLEMENTS: Readonly<Entitlements> = {
  enforced: true,
  plan: null,
  status: PlanStatus.Locked,
  trialStartedAt: null,
  expiresAt: null,
  daysLeft: null,
  trialEnding: false,
  canEdit: false,
  limits: PLAN_LIMITS,
};

export function trialEndOf(trialStartedAt: Date, trialEndsOverride: Date | null): Date {
  return trialEndsOverride ?? new Date(trialStartedAt.getTime() + TRIAL_DAYS * MS_PER_DAY);
}

function resolveTrial(trialStartedAt: Date, now: Date, trialEndsOverride: Date | null = null): Entitlements {
  const end = trialEndOf(trialStartedAt, trialEndsOverride);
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
  overrides?: BillingOverrides;
  whitelisted?: boolean;
}

export function resolveEntitlements({
  subscription,
  trialStartedAt,
  now,
  overrides = NO_BILLING_OVERRIDES,
  whitelisted = false,
}: ResolveEntitlementsInput): Entitlements {
  if (overrides.lockedAt) return LOCKED_ENTITLEMENTS;
  if (whitelisted || overrides.comped) return WHITELISTED_ENTITLEMENTS;
  return (subscription ? resolveSubscription(subscription, now) : null) ?? resolveTrial(trialStartedAt, now, overrides.trialEndsOverride);
}

export async function getEntitlements(orgId: string, now: Date = new Date()): Promise<Entitlements> {
  if (!isBillingEnabled()) return BILLING_OFF_ENTITLEMENTS;
  if (isBillingWhitelisted(orgId)) return WHITELISTED_ENTITLEMENTS;
  const [install, subscription] = await Promise.all([
    getShopInstall(orgId).catch((err: unknown) => {
      logger.warn('read shop install failed, ignoring billing overrides', { org_id: orgId, err });
      return null;
    }),
    getShopSubscription(orgId),
  ]);
  const overrides = overridesFromInstall(install);
  if (overrides.lockedAt || overrides.comped) return resolveEntitlements({ subscription, trialStartedAt: now, now, overrides });
  const fromSubscription = subscription ? resolveSubscription(subscription, now) : null;
  if (fromSubscription) return fromSubscription;
  return resolveTrial(await getOrCreateTrialStart(orgId), now, overrides.trialEndsOverride);
}

export interface ShopRecordsInput {
  orgId: string;
  install: ShopInstallRow;
  subscription: ShopSubscriptionRow | null;
  trialStartedAt: Date | null;
  now: Date;
}

export function entitlementsFromRecords({ orgId, install, subscription, trialStartedAt, now }: ShopRecordsInput): Entitlements {
  if (!isBillingEnabled()) return BILLING_OFF_ENTITLEMENTS;
  return resolveEntitlements({
    subscription,
    trialStartedAt: trialStartedAt ?? new Date(install.installed_at),
    now,
    overrides: overridesFromInstall(install),
    whitelisted: isBillingWhitelisted(orgId),
  });
}
