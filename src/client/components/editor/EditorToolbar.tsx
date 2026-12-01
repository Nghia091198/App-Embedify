import { ChevronLeft, ExternalLink } from 'lucide-react';
import { cn } from '@/client/lib/cn';

interface EditorToolbarProps {
  title: string;
  typeLabel: string;
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  onBack: () => void;
  liveStorefrontUrl: string | null;
  haravanAdminEditUrl: string | null;
}

/** Thanh trên cùng màn soạn block: quay lại danh sách, nội dung đang soạn, trạng thái lưu, nút Lưu. */
export function EditorToolbar({
  title,
  typeLabel,
  dirty,
  saving,
  onSave,
  onBack,
  liveStorefrontUrl,
  haravanAdminEditUrl,
}: EditorToolbarProps) {
  return (
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-slate-200 bg-white px-4 py-2.5 md:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ChevronLeft className="size-4" aria-hidden />
          Nội dung
        </button>
        <span aria-hidden className="h-7 w-px shrink-0 bg-slate-200" />
        <div className="min-w-0">
          <h1 className="truncate text-[15px] font-semibold text-slate-900">{title || '—'}</h1>
          <p className="text-xs text-slate-500">{typeLabel}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {dirty ? (
          <span className="inline-flex items-center gap-2 text-[13px] font-medium text-amber-800">
            <span aria-hidden className="size-2 rounded-full bg-amber-500" />
            Chưa lưu
          </span>
        ) : null}
        <ToolbarLink href={haravanAdminEditUrl} label="Xem trên admin" disabledHint="Chưa có domain shop hoặc thiếu blog." />
        <ToolbarLink
          href={liveStorefrontUrl}
          label="Xem trên website"
          disabledHint="Chưa có domain shop (đăng nhập lại) hoặc thiếu blog với bài viết."
        />
        <button
          type="button"
          onClick={onSave}
          disabled={saving || !dirty}
          className="inline-flex min-h-10 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? 'Đang lưu…' : 'Lưu & xuất bản'}
        </button>
      </div>
    </header>
  );
}

function ToolbarLink({ href, label, disabledHint }: { href: string | null; label: string; disabledHint: string }) {
  const enabled = Boolean(href);
  return (
    <a
      href={href ?? '#'}
      target={enabled ? '_blank' : undefined}
      rel={enabled ? 'noopener noreferrer' : undefined}
      onClick={enabled ? undefined : (e) => e.preventDefault()}
      aria-disabled={!enabled}
      title={enabled ? undefined : disabledHint}
      className={cn(
        'inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold',
        enabled ? 'text-brand-strong hover:bg-brand-soft' : 'cursor-not-allowed text-slate-400',
      )}
    >
      {label}
      <ExternalLink className="size-3.5" aria-hidden />
    </a>
  );
}
