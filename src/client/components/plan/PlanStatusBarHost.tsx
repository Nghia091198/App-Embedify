import { useCallback, useMemo, useState } from 'react';
import { PlanStatusBar } from '@/client/components/plan/PlanStatusBar';
import { buildPlanBarModel } from '@/client/lib/planView';
import { usePlan } from '@/client/stores/planStore';
import { collapsePlanBar, isPlanBarCollapsed } from '@/client/utils/planBarDismiss';

export function PlanStatusBarHost() {
  const { plan } = usePlan();
  const [collapsed, setCollapsed] = useState(() => isPlanBarCollapsed());
  const model = useMemo(() => buildPlanBarModel(plan), [plan]);

  const handleDismiss = useCallback(() => {
    collapsePlanBar();
    setCollapsed(true);
  }, []);

  if (!model || (model.dismissible && collapsed)) return null;
  return <PlanStatusBar model={model} onDismiss={handleDismiss} />;
}
