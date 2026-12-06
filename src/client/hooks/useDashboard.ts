import { useCallback } from 'react';
import { useSWRResource } from '@/client/hooks/useSWRResource';
import { getDashboard } from '@/client/services/dashboardService';
import type { AdminDashboardResponse } from '@/shared/types/widget';

export const DashboardPhase = {
  Loading: 'loading',
  Ready: 'ready',
  Error: 'error',
} as const;

export type DashboardState =
  | { phase: typeof DashboardPhase.Loading }
  | { phase: typeof DashboardPhase.Ready; data: AdminDashboardResponse; refreshing: boolean }
  | { phase: typeof DashboardPhase.Error; requestId: string | null };

export const DASHBOARD_KEY = 'dashboard';
export const DASHBOARD_STALE_MS = 5_000;

class DashboardError extends Error {
  constructor(readonly requestId: string | null) {
    super('dashboard_failed');
  }
}

const fetchDashboard = async (): Promise<AdminDashboardResponse> => {
  const r = await getDashboard();
  if (!r.ok || !r.data) throw new DashboardError(r.requestId);
  return r.data;
};

export function useDashboard() {
  const { data, error, validating, revalidate } = useSWRResource<AdminDashboardResponse>({
    key: DASHBOARD_KEY,
    fetcher: fetchDashboard,
    staleTimeMs: DASHBOARD_STALE_MS,
  });

  const reload = useCallback(() => {
    void revalidate({ foreground: true, force: true });
  }, [revalidate]);

  let state: DashboardState = { phase: DashboardPhase.Loading };
  if (data) {
    state = { phase: DashboardPhase.Ready, data, refreshing: validating };
  } else if (error instanceof DashboardError && !validating) {
    state = { phase: DashboardPhase.Error, requestId: error.requestId };
  }

  return { state, reload };
}
