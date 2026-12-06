import { IconBadge } from '@/client/components/ui/IconBadge';
import { IconMeaning, IconSize, type IconTone, TONE_BY_MEANING } from '@/client/components/ui/iconTones';
import { cn } from '@/client/lib/cn';
import { ADDED_PRODUCTS_TEXT_PREFIX, HistoryChangeKind } from '@/client/lib/historyDescribe';
import { actorInitials, type HistoryRowView } from '@/client/lib/historyTree';

interface KindStyle {
  icon: string;
  tone: IconTone;
}

const KIND_STYLE: Record<HistoryChangeKind, KindStyle> = {
  [HistoryChangeKind.Add]: { icon: 'add', tone: TONE_BY_MEANING[IconMeaning.Add] },
  [HistoryChangeKind.Edit]: { icon: 'edit', tone: TONE_BY_MEANING[IconMeaning.Edit] },
  [HistoryChangeKind.Delete]: { icon: 'delete', tone: TONE_BY_MEANING[IconMeaning.Delete] },
};

const BRANCH_ANCHOR_PX = 20;

interface HistoryChangeRowProps {
  row: HistoryRowView;
  isLast: boolean;
}

export function HistoryChangeRow({ row, isLast }: HistoryChangeRowProps) {
  const style = KIND_STYLE[row.kind];
  const addedProducts = row.kind === HistoryChangeKind.Add && row.text.startsWith(ADDED_PRODUCTS_TEXT_PREFIX);
  return (
    <li className="relative flex gap-3 py-2">
      <span
        aria-hidden
        className="absolute -left-[26px] top-0 w-0.5 bg-outline-variant"
        style={{ height: isLast ? BRANCH_ANCHOR_PX + 1 : '100%' }}
      />
      <span aria-hidden className="absolute -left-[26px] h-0.5 w-[26px] bg-outline-variant" style={{ top: BRANCH_ANCHOR_PX + 8 }} />
      <IconBadge icon={style.icon} tone={style.tone} size={IconSize.Small} className="relative" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-on-surface">{row.text}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-on-surface-variant">
          <span
            aria-hidden
            className="inline-flex size-[18px] shrink-0 items-center justify-center rounded-full bg-subtle text-[10px] font-medium text-on-surface"
          >
            {actorInitials(row.actorLabel)}
          </span>
          <span className="truncate" title={row.actorEmail ?? undefined}>
            {row.actorLabel}
          </span>
          <span aria-hidden>·</span>
          <span className="shrink-0">{row.time}</span>
        </p>
        {row.chips.length > 0 ? (
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {row.chips.map((chip, index) => (
              <li
                key={`${chip}:${index}`}
                className={cn(
                  'rounded-lg px-2 py-0.5 text-xs',
                  addedProducts
                    ? 'bg-tone-green-bg text-on-surface'
                    : 'border border-outline text-on-surface-variant',
                )}
              >
                {addedProducts ? `+ ${chip}` : chip}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </li>
  );
}
