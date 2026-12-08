import { useCallback, useState } from 'react';
import { Outlet } from 'react-router';
import { AppDrawer } from '@/client/components/layout/AppDrawer';
import { PlanStatusBarHost } from '@/client/components/plan/PlanStatusBarHost';
import { FloatingDock } from '@/client/components/layout/FloatingDock';
import { TourOverlay } from '@/client/components/onboarding/TourOverlay';
import { TourPicker } from '@/client/components/onboarding/TourPicker';
import { TourProvider } from '@/client/components/onboarding/TourProvider';
import { usePlanResource } from '@/client/hooks/usePlanResource';
import { PlanContext } from '@/client/stores/planStore';
import { TopBar } from '@/client/components/layout/TopBar';
import { useColorScheme } from '@/client/hooks/useColorScheme';
import { APP_INFO } from '@/client/lib/appVersion';
import { useMerchant } from '@/client/stores/merchantStore';
import { WIDGET_DEFAULTS } from '@/shared/constants/widgetDefaults';

const NARROW_VIEWPORT_QUERY = '(max-width: 767px)';

function isNarrowViewport(): boolean {
  return window.matchMedia(NARROW_VIEWPORT_QUERY).matches;
}

export function AppShell() {
  const merchant = useMerchant();
  const [drawerCollapsed, setDrawerCollapsed] = useState(isNarrowViewport);
  const { scheme, toggle } = useColorScheme();
  const planResource = usePlanResource();
  const shopName = merchant.orgname ?? merchant.email ?? merchant.orgid ?? '';

  const toggleDrawer = useCallback(() => setDrawerCollapsed((collapsed) => !collapsed), []);

  return (
    <PlanContext.Provider value={planResource}>
    <TourProvider>
    <div className="flex h-screen min-h-0 bg-background text-on-surface">
      <AppDrawer appName={WIDGET_DEFAULTS.APP_NAME} shopName={shopName} loginEmail={merchant.login_email ?? null} collapsed={drawerCollapsed} plan={planResource.plan} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          shopName={shopName}
          supportUrl={APP_INFO.supportUrl}
          drawerCollapsed={drawerCollapsed}
          onToggleDrawer={toggleDrawer}
          colorScheme={scheme}
          onToggleColorScheme={toggle}
        />
        <PlanStatusBarHost />
        <main className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-background">
          <Outlet />
        </main>
      </div>
      <FloatingDock />
      <TourOverlay />
      <TourPicker />
    </div>
    </TourProvider>
    </PlanContext.Provider>
  );
}
