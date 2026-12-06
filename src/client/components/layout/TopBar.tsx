import { Link, useLocation } from 'react-router';
import { breadcrumbsOf } from '@/client/app/routes';
import { Icon } from '@/client/components/ui/Icon';
import { useCarriedNavigation } from '@/client/hooks/useCarriedNavigation';
import { ColorScheme } from '@/client/hooks/useColorScheme';

interface TopBarProps {
  shopName: string;
  supportUrl: string;
  drawerCollapsed: boolean;
  onToggleDrawer: () => void;
  colorScheme: ColorScheme;
  onToggleColorScheme: () => void;
}

const ICON_BUTTON_CLASS =
  'inline-flex size-10 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-hover';

export function TopBar({
  shopName,
  supportUrl,
  drawerCollapsed,
  onToggleDrawer,
  colorScheme,
  onToggleColorScheme,
}: TopBarProps) {
  const { pathname } = useLocation();
  const { toLocation } = useCarriedNavigation();
  const crumbs = breadcrumbsOf(pathname);
  const isDark = colorScheme === ColorScheme.Dark;

  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b border-outline-variant bg-surface px-3 md:px-4">
      <button
        type="button"
        onClick={onToggleDrawer}
        aria-label={drawerCollapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
        aria-expanded={!drawerCollapsed}
        className={ICON_BUTTON_CLASS}
      >
        <Icon name={drawerCollapsed ? 'menu' : 'menu_open'} className="text-[24px]" />
      </button>

      <nav aria-label="Đường dẫn" className="min-w-0 flex-1">
        <ol className="flex min-w-0 items-center gap-1 text-sm text-on-surface-variant">
          {crumbs.map((crumb, index) => {
            const isLast = index === crumbs.length - 1;
            return (
              <li key={crumb.label} className="flex min-w-0 items-center gap-1">
                {index > 0 ? <Icon name="chevron_right" className="text-[18px]" /> : null}
                {crumb.to && !isLast ? (
                  <Link to={toLocation(crumb.to)} className="truncate rounded px-1 hover:text-on-surface">
                    {crumb.label}
                  </Link>
                ) : (
                  <span
                    className={isLast ? 'truncate px-1 font-medium text-on-surface' : 'truncate px-1'}
                    aria-current={isLast ? 'page' : undefined}
                  >
                    {crumb.label}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      <button
        type="button"
        onClick={onToggleColorScheme}
        aria-label={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
        className={ICON_BUTTON_CLASS}
      >
        <Icon name={isDark ? 'light_mode' : 'dark_mode'} className="text-[24px]" />
      </button>
      <a
        href={supportUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-3 text-sm font-medium text-on-surface-variant hover:bg-hover"
      >
        <Icon name="help" className="text-[20px]" />
        <span className="hidden sm:inline">Hỗ trợ</span>
      </a>
      <span
        className="hidden h-10 max-w-[220px] shrink-0 items-center gap-2 rounded-full border border-outline-variant bg-surface px-3 text-sm font-medium text-on-surface md:inline-flex"
        title={shopName}
      >
        <Icon name="storefront" className="text-[20px]" />
        <span className="truncate">{shopName}</span>
      </span>
    </header>
  );
}
