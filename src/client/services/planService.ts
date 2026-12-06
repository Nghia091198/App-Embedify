import { api } from '@/client/lib/apiClient';
import { ApiRoute } from '@/shared/constants/apiRoutes';
import type { AdminPlanResponse } from '@/shared/types/adminApi';

export function getPlan(signal?: AbortSignal) {
  return api.get<AdminPlanResponse>(ApiRoute.AdminPlan, { signal, cache: 'no-store' });
}
