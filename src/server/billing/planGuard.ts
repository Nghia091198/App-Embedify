import { ApiErrorCode } from '../../shared/constants/apiErrors.js';
import type { Entitlements } from './entitlements.js';

export type PlanGuardCode = typeof ApiErrorCode.PlanLocked;

export function checkPlanForSave(entitlements: Pick<Entitlements, 'canEdit'>): PlanGuardCode | null {
  return entitlements.canEdit ? null : ApiErrorCode.PlanLocked;
}
