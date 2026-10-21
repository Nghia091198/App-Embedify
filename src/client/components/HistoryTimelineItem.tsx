import { useState } from 'react';
import { ChevronDown, ImageIcon } from 'lucide-react';
import { getBlockHistoryActionPhrase } from '@/shared/lib/blockHistoryDiff';
import { formatRelativeTimeVi } from '@/client/lib/formatRelativeTimeVi';
import { normalizeHaravanImageUrl } from '@/shared/lib/haravanImageUrl';
import {
  HISTORY_ACTION_BADGE,
  HISTORY_ACTION_DOT,
  HISTORY_CHANGE_DOT,
  HISTORY_CHANGE_LABEL,
} from '@/client/lib/historyTimelineStyle';
import { resolveHistoryHoverEmail } from '@/shared/lib/shopInfo';
import { cn } from '@/client/lib/cn';
import type { ProductHistoryChange, WidgetBlockHistoryAction, WidgetBlockHistoryItem } from '@/shared/types/widget';

interface HistoryTimelineItemProps {
  item: WidgetBlockHistoryItem;
  isLast: boolean;
  operatorEmail?: string | null;
}

function ActionBadge({ action }: { action: WidgetBlockHistoryAction }) {
  const s = HISTORY_ACTION_BADGE[action] ?? HISTORY_ACTION_BADGE.updated;
  return (
    <span
      className={cn(
        'inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium',
        s.bg,
        s.text,
      )}
    >
      {s.label}
    </span>
  );
}

function ProductChangeRow({ change }: { change: ProductHistoryChange }) {
  const dot = HISTORY_CHANGE_DOT[change.type] ?? 'bg-slate-400';
  const label = HISTORY_CHANGE_LABEL[change.type] ?? change.type;
  return (
    <div className="flex items-center gap-2 py-1 text-xs text-slate-600">
      <span className={cn('size-1.5 shrink-0 rounded-full', dot)} aria-hidden />
      <span className="shrink-0 text-slate-400">{label}</span>
      <span className="min-w-0 truncate">{change.product_title}</span>
    </div>
  );
}

function ActorAvatar({ name }: { name: string }) {
  const initials = name.trim().slice(0, 2).toUpperCase() || '?';
  return (
    <span
      className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#e1f5ee] text-[9px] font-medium text-[#085041]"
      aria-hidden
    >
      {initials}
    </span>
  );
}

export function HistoryTimelineItem({ item, isLast, operatorEmail }: HistoryTimelineItemProps) {
  const [expanded, setExpanded] = useState(false);
  const thumb = normalizeHaravanImageUrl(item.content_thumbnail);
  const blockLabel = item.block_label?.trim() || 'Block sản phẩm';
  const contentTitle = item.content_title?.trim() || 'Nội dung';
  const actionPhrase = getBlockHistoryActionPhrase(item.action);
  const hasProductChanges = item.product_changes.length > 0;

  const hoverEmail = resolveHistoryHoverEmail(operatorEmail, item.actor_email);
  const actorName = item.actor_name?.trim() || hoverEmail || '';
  const showActor = Boolean(actorName);

  return (
    <div className="flex gap-0">
      <div className="flex w-10 shrink-0 flex-col items-center">
        <span
          className={cn('z-[1] mt-[18px] size-2.5 shrink-0 rounded-full', HISTORY_ACTION_DOT[item.action])}
          aria-hidden
        />
        {!isLast ? <span className="mt-1 w-0.5 flex-1 rounded-full bg-slate-200" aria-hidden /> : null}
      </div>

      <article
        className={cn(
          'history-card mb-2 ml-1 mt-2 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3.5 transition-colors hover:border-slate-300',
        )}
      >
        <div className="flex items-start gap-3">
          <div className="size-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
            {thumb ? (
              <img
                src={thumb}
                alt=""
                className="size-full object-cover"
                loading="lazy"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className="flex size-full items-center justify-center text-slate-300" aria-hidden>
                <ImageIcon className="size-5" strokeWidth={1.5} />
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900">{contentTitle}</p>
            <p className="mt-0.5 text-xs text-slate-500">
              {actionPhrase}{' '}
              <span className="font-medium text-slate-800">{blockLabel}</span>
            </p>
            {hasProductChanges ? (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="mt-1.5 inline-flex items-center gap-1 p-0 text-xs text-slate-400 hover:text-slate-600"
                aria-expanded={expanded}
              >
                <ChevronDown
                  className={cn('size-3 shrink-0 transition-transform duration-150', expanded && 'rotate-180')}
                  aria-hidden
                />
                {item.product_changes.length} thay đổi sản phẩm
              </button>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <ActionBadge action={item.action} />
            <span className="text-[11px] text-slate-400">{formatRelativeTimeVi(item.created_at)}</span>
          </div>
        </div>

        {expanded && hasProductChanges ? (
          <div className="mt-2.5 border-t border-slate-100 pt-2.5">
            {item.product_changes.map((ch, i) => (
              <ProductChangeRow key={`${ch.type}-${ch.product_id}-${i}`} change={ch} />
            ))}
          </div>
        ) : null}

        {showActor ? (
          <div className="mt-2.5 flex items-center gap-1.5 border-t border-slate-100 pt-2">
            <ActorAvatar name={actorName} />
            <p className="text-xs text-slate-500">
              Thực hiện bởi{' '}
              {hoverEmail ? (
                <span
                  className="cursor-default font-medium text-slate-800 underline decoration-dotted decoration-slate-300 underline-offset-2"
                  title={hoverEmail}
                >
                  {actorName}
                </span>
              ) : (
                <span className="font-medium text-slate-800">{actorName}</span>
              )}
            </p>
          </div>
        ) : null}
      </article>
    </div>
  );
}
