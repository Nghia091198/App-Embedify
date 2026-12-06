import type { HistoryFilter } from '@/client/app/historyQuery';
import { api } from '@/client/lib/apiClient';
import { ApiRoute } from '@/shared/constants/apiRoutes';
import type { AdminHistoryResponse } from '@/shared/types/widget';

export interface ListHistoryInput {
  filter: HistoryFilter;
  cursor?: string;
  signal?: AbortSignal;
}

export function listHistory({ filter, cursor, signal }: ListHistoryInput) {
  return api.get<AdminHistoryResponse>(ApiRoute.AdminHistory, {
    query: { type: filter.type, user: filter.user, range: filter.range, cursor },
    signal,
    cache: 'no-store',
  });
}
