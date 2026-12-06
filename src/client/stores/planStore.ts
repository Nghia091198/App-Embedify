import { createContext, useContext } from 'react';
import type { PlanResource } from '@/client/hooks/usePlanResource';

const NO_PLAN: PlanResource = {
  plan: null,
  loading: false,
  failed: false,
  reload: () => undefined,
};

export const PlanContext = createContext<PlanResource>(NO_PLAN);

export function usePlan(): PlanResource {
  return useContext(PlanContext);
}
