import { getEntitlements } from '../../billing/entitlements.js';
import type { AdminPlanResponse } from '../../../shared/types/adminApi.js';

export async function loadPlan({ orgId }: { orgId: string }): Promise<AdminPlanResponse> {
  const entitlements = await getEntitlements(orgId);
  return {
    enforced: entitlements.enforced,
    plan: entitlements.plan,
    status: entitlements.status,
    trial_started_at: entitlements.trialStartedAt,
    expires_at: entitlements.expiresAt,
    days_left: entitlements.daysLeft,
    trial_ending: entitlements.trialEnding,
    can_edit: entitlements.canEdit,
    limits: entitlements.limits,
  };
}
