import { useCallback } from 'react';
import { useSWRResource } from '@/client/hooks/useSWRResource';
import { getPlan } from '@/client/services/planService';
import type { AdminPlanResponse } from '@/shared/types/adminApi';

export const PLAN_KEY = 'plan';
export const PLAN_STALE_MS = 30_000;

class PlanLoadError extends Error {
  constructor() {
    super('plan_failed');
  }
}

const fetchPlan = async (): Promise<AdminPlanResponse> => {
  const r = await getPlan();
  if (!r.ok || !r.data) throw new PlanLoadError();
  return r.data;
};

export interface PlanResource {
  plan: AdminPlanResponse | null;
  loading: boolean;
  failed: boolean;
  reload: () => void;
}

export function usePlanResource(): PlanResource {
  const { data, error, loading, validating, revalidate } = useSWRResource<AdminPlanResponse>({
    key: PLAN_KEY,
    fetcher: fetchPlan,
    staleTimeMs: PLAN_STALE_MS,
  });

  const reload = useCallback(() => {
    void revalidate({ foreground: true, force: true });
  }, [revalidate]);

  return {
    plan: data ?? null,
    loading,
    failed: !data && error instanceof PlanLoadError && !validating,
    reload,
  };
}
