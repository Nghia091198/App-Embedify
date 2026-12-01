import { FileText, History, Info, LifeBuoy, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import type { AppView } from '@/client/lib/appViewQuery';
import { cn } from '@/client/lib/cn';

interface NavItem {
  view: AppView;
  label: string;
  icon: LucideIcon;
}

const MAIN_NAV: readonly NavItem[] = [
  { view: 'content', label: 'Nội dung', icon: FileText },
  { view: 'history', label: 'Lịch sử', icon: History },
  { view: 'settings', label: 'Thiết lập', icon: SlidersHorizontal },
];

interface AppSidebarProps {
  appName: string;
  shopName: string;
  current: AppView;
  onNavigate: (view: AppView) => void;
  supportUrl: string;
}

/** Điều hướng chính: cột trái trên màn rộng, thanh ngang trên cùng khi hẹp (vd. khung iframe hẹp trong admin Haravan). */
export function AppSidebar({ appName, shopName, current, onNavigate, supportUrl }: AppSidebarProps) {
  return (
    <aside className="flex shrink-0 flex-col gap-4 border-b border-slate-200 bg-white px-4 py-3 md:w-60 md:gap-7 md:border-b-0 md:border-r md:py-5">
      <div className="flex items-center gap-3 px-2">
        <img src="/favicon.svg" alt="" className="size-8" />
        <div className="min-w-0">
          <p className="text-[15px] font-bold leading-tight text-slate-900">{appName}</p>
          <p className="truncate text-xs text-slate-500">{shopName}</p>
        </div>
      </div>

      <nav aria-label="Điều hướng chính" className="-mx-1 flex gap-1 overflow-x-auto px-1 md:mx-0 md:flex-col md:px-0">
        {MAIN_NAV.map(({ view, label, icon: Icon }) => (
          <NavButton key={view} active={current === view} onClick={() => onNavigate(view)} icon={Icon} label={label} />
        ))}
      </nav>

      <div className="mt-auto hidden flex-col gap-1 md:flex">
        <NavButton active={current === 'about'} onClick={() => onNavigate('about')} icon={Info} label="Về Embedify" />
        <a
          href={supportUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <LifeBuoy className="size-5" aria-hidden />
          Liên hệ hỗ trợ
        </a>
      </div>
    </aside>
  );
}

function NavButton({
  active,
  onClick,
  icon: Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: LucideIcon;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex min-h-11 shrink-0 items-center gap-3 rounded-lg px-3 text-sm transition-colors',
        active ? 'bg-brand-soft font-semibold text-brand-strong' : 'font-medium text-slate-700 hover:bg-slate-50',
      )}
    >
      <Icon className="size-5" aria-hidden />
      {label}
    </button>
  );
}
