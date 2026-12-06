import { api } from '@/client/lib/apiClient';
import { ApiRoute } from '@/shared/constants/apiRoutes';
import type { AdminDashboardResponse } from '@/shared/types/widget';

export function getDashboard(signal?: AbortSignal) {
  return api.get<AdminDashboardResponse>(ApiRoute.AdminDashboard, { signal, cache: 'no-store' });
}
