import type { PlanLimits } from '../types/plan.js';

export const PlanId = {
  Trial: 'trial',
  Paid: 'paid',
} as const;

export type PlanId = (typeof PlanId)[keyof typeof PlanId];

export const PlanStatus = {
  Unlimited: 'unlimited',
  Trialing: 'trialing',
  TrialEnded: 'trial_ended',
  Active: 'active',
  PlanEnded: 'plan_ended',
  PaymentFailed: 'payment_failed',
  Locked: 'locked',
} as const;

export type PlanStatus = (typeof PlanStatus)[keyof typeof PlanStatus];

export const UNLIMITED = null;

export const PLAN_LIMITS: Readonly<PlanLimits> = {
  contents: UNLIMITED,
  blocksPerContent: 10,
  productsPerBlock: 15,
  analyticsDays: 180,
  historyDays: 180,
};

export const DATA_RETENTION_DAYS = 240;

export const PLAN_NAME = 'Embedify';

export const PLAN_PRICE_VND = 129_000;

export const TRIAL_DAYS = 14;
export const TRIAL_ENDING_DAYS = 3;
export const MS_PER_DAY = 24 * 60 * 60 * 1000;
