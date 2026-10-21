import { blockHistoryMessageParts } from '@/shared/lib/blockHistoryDiff';
import { formatRelativeTimeVi } from '@/client/lib/formatRelativeTimeVi';
import { normalizeHaravanImageUrl } from '@/shared/lib/haravanImageUrl';
import type { WidgetBlockHistoryItem } from '@/shared/types/widget';

interface HistoryActivityRowProps {
  item: WidgetBlockHistoryItem;
  compact?: boolean;
}

export function HistoryActivityRow({ item, compact = false }: HistoryActivityRowProps) {
  const parts = blockHistoryMessageParts(item.content_title, item.action, item.block_label);
  const thumb = normalizeHaravanImageUrl(item.content_thumbnail);

  return (
    <div className="flex gap-2.5">
      <div
        className={
          compact
            ? 'size-9 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-100'
            : 'size-11 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100'
        }
      >
        {thumb ? (
          <img
            src={thumb}
            alt=""
            className="size-full object-cover"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className="flex size-full items-center justify-center text-slate-400" aria-hidden>
            <span className="material-symbols-outlined text-[20px]">image</span>
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-snug text-slate-900">
          <span className="font-medium">{parts.contentTitle}</span>{' '}
          <span className="font-normal text-xs">{parts.actionPhrase}</span>{' '}
          <span className="font-medium">{parts.blockLabel}</span>
        </p>
        <p className={`text-slate-400 ${compact ? 'mt-1 text-xs' : 'mt-1.5 text-xs'}`}>
          {formatRelativeTimeVi(item.created_at)}
        </p>
      </div>
    </div>
  );
}
