import { TourTarget } from '@/client/content/onboardingTour';
import { Button } from '@/client/components/ui/Button';
import { Icon } from '@/client/components/ui/Icon';
import { cn } from '@/client/lib/cn';

interface EditorTopBarProps {
  title: string;
  subtitle: string;
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  onBack: () => void;
  liveStorefrontUrl: string | null;
  haravanAdminEditUrl: string | null;
  readOnly?: boolean;
}

export function EditorTopBar({
  title,
  subtitle,
  dirty,
  saving,
  onSave,
  onBack,
  liveStorefrontUrl,
  haravanAdminEditUrl,
  readOnly = false,
}: EditorTopBarProps) {
  return (
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-outline-variant bg-surface px-3 py-2 md:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Về danh sách nội dung"
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-hover"
        >
          <Icon name="arrow_back" className="text-[24px]" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-base font-medium text-on-surface">{title || '—'}</h1>
          <p className="flex items-center gap-2 text-xs text-on-surface-variant">
            <span className="truncate">{subtitle}</span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1">
              <span aria-hidden className={cn('size-2 rounded-full', dirty ? 'bg-accent ring-1 ring-warning' : 'bg-primary')} />
              {dirty ? 'Chưa lưu' : 'Đã lưu'}
            </span>
            {readOnly ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-subtle px-1.5 py-0.5 font-medium text-on-surface">
                <Icon name="lock" className="text-[14px]" />
                Chỉ xem
              </span>
            ) : null}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        <TopBarLink href={haravanAdminEditUrl} label="Xem trên admin" disabledHint="Chưa có domain shop hoặc thiếu blog." />
        <TopBarLink
          href={liveStorefrontUrl}
          label="Xem trên website"
          disabledHint="Chưa có domain shop (đăng nhập lại) hoặc thiếu blog với bài viết."
          tourTarget={TourTarget.ViewLive}
        />
        <Button data-tour={TourTarget.Save} onClick={onSave} disabled={saving || !dirty || readOnly}>
          {saving ? 'Đang lưu…' : 'Lưu & xuất bản'}
        </Button>
      </div>
    </header>
  );
}

function TopBarLink({ href, label, disabledHint, tourTarget }: { href: string | null; label: string; disabledHint: string; tourTarget?: TourTarget }) {
  const enabled = Boolean(href);
  return (
    <a
      data-tour={tourTarget}
      href={href ?? '#'}
      target={enabled ? '_blank' : undefined}
      rel={enabled ? 'noopener noreferrer' : undefined}
      onClick={enabled ? undefined : (event) => event.preventDefault()}
      aria-disabled={!enabled}
      title={enabled ? undefined : disabledHint}
      className={cn(
        'inline-flex h-10 items-center gap-1 rounded-[20px] px-3 text-sm font-medium',
        enabled ? 'text-primary hover:bg-hover' : 'cursor-not-allowed text-on-surface-variant opacity-50',
      )}
    >
      {label}
      <Icon name="open_in_new" className="text-[18px]" />
    </a>
  );
}
