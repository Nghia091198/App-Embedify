import { HistoryActorName } from '@/client/components/history/HistoryActorName';
import { HistoryChangeRow } from '@/client/components/history/HistoryChangeRow';
import { Icon } from '@/client/components/ui/Icon';
import { IconBadge } from '@/client/components/ui/IconBadge';
import { IconMeaning, IconSize, type IconTone, TONE_BY_MEANING } from '@/client/components/ui/iconTones';
import { cn } from '@/client/lib/cn';
import type { HistoryContentGroup, HistoryDayGroup } from '@/client/lib/historyTree';
import { ContentType, contentTypeLabel } from '@/shared/constants/contentType';

const TYPE_ICON: Record<ContentType, string> = {
  [ContentType.Article]: 'article',
  [ContentType.Page]: 'web',
  [ContentType.Product]: 'inventory_2',
};

const TYPE_TONE: Record<ContentType, IconTone> = {
  [ContentType.Article]: TONE_BY_MEANING[IconMeaning.Article],
  [ContentType.Page]: TONE_BY_MEANING[IconMeaning.Page],
  [ContentType.Product]: TONE_BY_MEANING[IconMeaning.Product],
};

interface ContentGroupProps {
  group: HistoryContentGroup;
  open: boolean;
  onToggle: (key: string) => void;
  onOpenContent: (group: HistoryContentGroup) => void;
}

function HistoryContent({ group, open, onToggle, onOpenContent }: ContentGroupProps) {
  const bodyId = `history-body-${group.key}`;
  return (
    <li className="relative mb-2.5">
      <span aria-hidden className="absolute -left-[33px] top-[26px] h-0.5 w-[33px] bg-outline-variant" />
      <span aria-hidden className="absolute -left-[37px] top-[22px] size-2.5 rounded-full border-2 border-outline bg-surface" />
      <div className="overflow-hidden rounded-xl border border-outline-variant bg-surface shadow-card">
        <div className="flex min-h-[52px] items-center gap-1 pr-2">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={() => onToggle(group.key)}
            className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 px-3.5 text-left hover:bg-hover"
          >
            <IconBadge icon={TYPE_ICON[group.contentType]} tone={TYPE_TONE[group.contentType]} size={IconSize.Small} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-on-surface">{group.title}</span>
              <span className="block text-xs text-on-surface-variant">
                {contentTypeLabel(group.contentType)} · {group.rows.length} thay đổi
              </span>
            </span>
            <Icon name="expand_more" className={cn('text-[24px] text-on-surface-variant transition-transform duration-200', open && 'rotate-180')} />
          </button>
          {group.canOpen ? (
            <button
              type="button"
              aria-label={`Mở màn soạn block của ${group.title}`}
              onClick={() => onOpenContent(group)}
              className="flex size-10 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-hover"
            >
              <Icon name="open_in_new" className="text-[20px]" />
            </button>
          ) : null}
        </div>
        <div data-history-actors className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 pb-2.5 pl-[58px] text-xs text-on-surface-variant">
          <span>Thao tác bởi</span>
          {group.actors.map((actor) => (
            <HistoryActorName key={`${actor.email ?? ''}|${actor.label}`} actor={actor} />
          ))}
        </div>
        {open ? (
          <ul id={bodyId} className="wg-fade-in relative border-t border-outline-variant py-1 pl-[58px] pr-4">
            {group.rows.map((row, index) => (
              <HistoryChangeRow key={row.id} row={row} isLast={index === group.rows.length - 1} />
            ))}
          </ul>
        ) : null}
      </div>
    </li>
  );
}

interface HistoryTreeProps {
  days: HistoryDayGroup[];
  isOpen: (key: string) => boolean;
  onToggle: (key: string) => void;
  onOpenContent: (group: HistoryContentGroup) => void;
}

export function HistoryTree({ days, isOpen, onToggle, onOpenContent }: HistoryTreeProps) {
  return (
    <div className="relative pl-11">
      <span aria-hidden className="absolute bottom-0 left-[11px] top-3 w-0.5 bg-outline-variant" />
      {days.map((day, dayIndex) => (
        <section key={day.key} aria-label={day.dateText ? `${day.label}, ${day.dateText}` : day.label} className="relative mb-5">
          <div className="mb-2.5 flex min-h-7 flex-wrap items-center gap-x-2.5 gap-y-1">
            <span
              aria-hidden
              className={cn(
                'absolute -left-11 top-0.5 flex size-6 items-center justify-center rounded-full text-on-primary ring-4 ring-background',
                dayIndex === 0 ? 'bg-primary' : 'bg-outline',
              )}
            >
              <Icon name={dayIndex === 0 ? 'today' : 'event'} className="text-[15px]" />
            </span>
            <h2 className="text-base font-medium text-on-surface">{day.label}</h2>
            {day.dateText ? <span className="text-sm text-on-surface-variant">{day.dateText}</span> : null}
            <span className="rounded-md bg-subtle px-2 py-0.5 text-xs text-on-surface-variant">{day.changeCount} thay đổi</span>
          </div>
          <ul>
            {day.contents.map((group) => (
              <HistoryContent key={group.key} group={group} open={isOpen(group.key)} onToggle={onToggle} onOpenContent={onOpenContent} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
