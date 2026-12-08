import { Link, type To, useLocation } from 'react-router';
import {
  AppRoute,
  contentListPath,
  DEFAULT_CONTENT_TYPE,
  isPathUnder,
  settingsPath,
  SettingsSection,
} from '@/client/app/routes';
import { BrandMark } from '@/client/components/brand/BrandMark';
import { Icon } from '@/client/components/ui/Icon';
import { useCarriedNavigation } from '@/client/hooks/useCarriedNavigation';
import { BADGE_CLASS } from '@/client/components/plan/sidebarBadgeClass';
import { TourTarget } from '@/client/content/onboardingTour';
import { cn } from '@/client/lib/cn';
import { sidebarBadge, type SidebarBadge } from '@/client/lib/planView';
import type { AdminPlanResponse } from '@/shared/types/adminApi';

interface NavItem {
  label: string;
  icon: string;
  path: string;
  isActive: (pathname: string) => boolean;
  tourTarget?: TourTarget;
}

interface NavGroup {
  label: string;
  items: readonly NavItem[];
}

const THEME_SETTINGS_PATH = settingsPath(SettingsSection.Theme);

const NAV_GROUPS: readonly NavGroup[] = [
  {
    label: 'Quản lý',
    items: [
      {
        label: 'Tổng quan',
        icon: 'dashboard',
        path: AppRoute.Dashboard,
        isActive: (pathname) => isPathUnder(pathname, AppRoute.Dashboard) && pathname !== AppRoute.DashboardEvents,
      },
      {
        label: 'Thiết lập nội dung',
        icon: 'article',
        path: contentListPath(DEFAULT_CONTENT_TYPE),
        isActive: (pathname) => isPathUnder(pathname, AppRoute.Content),
        tourTarget: TourTarget.NavContent,
      },
      {
        label: 'Sự kiện ghi nhận',
        icon: 'ads_click',
        path: AppRoute.DashboardEvents,
        isActive: (pathname) => pathname === AppRoute.DashboardEvents,
      },
      {
        label: 'Lịch sử',
        icon: 'history',
        path: AppRoute.History,
        isActive: (pathname) => isPathUnder(pathname, AppRoute.History),
      },
    ],
  },
  {
    label: 'Cấu hình',
    items: [
      {
        label: 'Cấu hình',
        icon: 'palette',
        path: settingsPath(),
        isActive: (pathname) => isPathUnder(pathname, AppRoute.Settings) && pathname !== THEME_SETTINGS_PATH,
      },
      {
        label: 'Theme & giỏ hàng',
        icon: 'shopping_cart',
        path: THEME_SETTINGS_PATH,
        isActive: (pathname) => pathname === THEME_SETTINGS_PATH,
      },
    ],
  },
];

const PLAN_NAV_GROUP: NavGroup = {
  label: 'Tài khoản',
  items: [
    {
      label: 'Gói dịch vụ',
      icon: 'workspace_premium',
      path: AppRoute.Plan,
      isActive: (pathname) => isPathUnder(pathname, AppRoute.Plan),
    },
  ],
};

const FOX_THEME_ITEM: NavItem = {
  label: 'FOX Theme',
  icon: 'style',
  path: AppRoute.FoxTheme,
  isActive: (pathname) => isPathUnder(pathname, AppRoute.FoxTheme),
};

const ABOUT_ITEM: NavItem = {
  label: 'Về Embedify',
  icon: 'info',
  path: AppRoute.About,
  isActive: (pathname) => isPathUnder(pathname, AppRoute.About),
};

const FOOTER_ITEMS: readonly NavItem[] = [FOX_THEME_ITEM, ABOUT_ITEM];

interface AppDrawerProps {
  appName: string;
  shopName: string;
  loginEmail?: string | null;
  collapsed: boolean;
  plan: AdminPlanResponse | null;
}

export function AppDrawer({ appName, shopName, loginEmail = null, collapsed, plan }: AppDrawerProps) {
  const { pathname } = useLocation();
  const { toLocation } = useCarriedNavigation();
  const navGroups = plan?.enforced ? [...NAV_GROUPS, PLAN_NAV_GROUP] : NAV_GROUPS;
  const badge = sidebarBadge(plan);

  return (
    <aside
      className={cn(
        'flex shrink-0 flex-col gap-4 border-r border-sidebar-active bg-sidebar py-4 transition-[width] duration-200',
        collapsed ? 'w-16 items-center px-2' : 'w-64 px-3',
      )}
    >
      <div className={cn('flex min-h-10 items-center gap-3', collapsed ? 'justify-center' : 'px-3')}>
        <BrandMark />
        {collapsed ? null : <p className="truncate text-lg font-bold text-on-sidebar-active">{appName}</p>}
      </div>

      <div
        className={cn(
          'flex min-h-10 items-center gap-2 rounded-xl bg-sidebar-active text-on-sidebar-active',
          collapsed ? 'size-10 justify-center' : 'px-3 py-2',
        )}
        title={loginEmail ? `${shopName}\n${loginEmail}` : shopName}
        role="group"
        aria-label={`Shop ${shopName}`}
      >
        <Icon name="storefront" className="shrink-0 text-[20px]" />
        {collapsed ? null : (
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium">{shopName}</span>
            {loginEmail ? (
              <span data-login-email className="truncate text-xs text-on-sidebar">
                {loginEmail}
              </span>
            ) : null}
          </span>
        )}
      </div>

      <nav aria-label="Điều hướng chính" className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
        {navGroups.map((group) => (
          <div key={group.label} className="flex flex-col gap-1">
            {collapsed ? null : (
              <p className="px-4 pb-1 text-xs font-medium uppercase tracking-wider text-sidebar-label">{group.label}</p>
            )}
            {group.items.map((item) => (
              <DrawerLink key={item.path} item={item} active={item.isActive(pathname)} collapsed={collapsed} to={toLocation(item.path)} badge={item.path === AppRoute.Plan ? badge : null} />
            ))}
          </div>
        ))}
      </nav>

      <div className="flex flex-col gap-1">
        {FOOTER_ITEMS.map((item) => (
          <DrawerLink key={item.path} item={item} active={item.isActive(pathname)} collapsed={collapsed} to={toLocation(item.path)} />
        ))}
      </div>
    </aside>
  );
}

interface DrawerLinkProps {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  to: To;
  badge?: SidebarBadge | null;
}

function DrawerLink({ item, active, collapsed, to, badge }: DrawerLinkProps) {
  return (
    <Link
      to={to}
      data-tour={item.tourTarget}
      title={collapsed ? item.label : undefined}
      aria-label={collapsed ? item.label : undefined}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex min-h-12 items-center gap-3 rounded-[28px] border-l-[3px] border-transparent text-sm font-medium transition-colors',
        collapsed ? 'size-12 justify-center' : 'px-4',
        active
          ? 'border-accent bg-sidebar-active text-on-sidebar-active'
          : 'text-on-sidebar hover:bg-sidebar-active/60',
      )}
    >
      <Icon name={item.icon} filled={active} className="text-[24px]" />
      {collapsed ? null : <span className="truncate">{item.label}</span>}
      {collapsed || !badge ? null : (
        <span className={cn('ml-auto shrink-0 rounded-full px-2 py-0.5 text-xs font-bold', BADGE_CLASS[badge.tone])}>{badge.label}</span>
      )}
    </Link>
  );
}
