import { Icon } from '@/client/components/ui/Icon';
import { THEME_SYNC_NOTE, THEME_SYNC_POLICY } from '@/client/content/planBenefits';

interface ThemeSyncPolicyProps {
  action?: { href: string; label: string };
}

export function ThemeSyncPolicy({ action }: ThemeSyncPolicyProps) {
  return (
    <section
      aria-label="Chính sách đồng bộ giao diện"
      className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-tone-gold-fg/30 bg-tone-gold-bg p-4"
    >
      <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-sidebar">
        <Icon name="sync" filled className="text-[24px]" />
      </span>
      <div className="min-w-0 flex-1 basis-64">
        <p className="text-base font-bold text-on-surface">{THEME_SYNC_POLICY}</p>
        <p className="mt-0.5 text-sm text-on-surface-variant">{THEME_SYNC_NOTE}</p>
      </div>
      {action ? (
        <a
          href={action.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[20px] bg-primary px-5 text-sm font-medium text-on-primary hover:opacity-90"
        >
          {action.label}
          <Icon name="arrow_outward" className="text-[18px]" />
        </a>
      ) : null}
    </section>
  );
}
