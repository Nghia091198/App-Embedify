import { useId } from 'react';
import { Icon } from '@/client/components/ui/Icon';
import { cn } from '@/client/lib/cn';
import { formatCount, type FilterCounts } from '@/client/lib/contentCounts';
import { ContentBlockStatus } from '@/shared/constants/contentStatus';

interface FilterOption {
  status: ContentBlockStatus | undefined;
  label: string;
  count: (counts: FilterCounts) => number | null;
}

const FILTER_OPTIONS: readonly FilterOption[] = [
  { status: undefined, label: 'Tất cả', count: (counts) => counts.all },
  { status: ContentBlockStatus.Configured, label: 'Đã có block', count: (counts) => counts.configured },
  { status: ContentBlockStatus.Empty, label: 'Chưa có block', count: (counts) => counts.empty },
];

interface ContentFilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  status: ContentBlockStatus | undefined;
  onStatusChange: (status: ContentBlockStatus | undefined) => void;
  counts: FilterCounts | null;
}

export function ContentFilterBar({ search, onSearchChange, status, onStatusChange, counts }: ContentFilterBarProps) {
  const inputId = useId();
  return (
    <div
      className={cn(
        'flex min-h-12 flex-wrap items-center gap-x-2 gap-y-1 rounded-[24px] border border-outline-variant bg-surface py-1.5 pl-4 pr-1.5 text-on-surface-variant transition-[background-color,box-shadow] duration-200',
        'has-[input:focus-visible]:shadow-[0_0_0_2px_rgb(var(--md-primary))]',
        'motion-reduce:transition-none',
      )}
    >
      <div className="flex min-w-[220px] flex-1 items-center gap-2.5">
        <Icon name="search" className="text-[22px]" />
        <input
          id={inputId}
          type="text"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Tìm nội dung…"
          aria-label="Tìm nội dung"
          autoComplete="off"
          className="h-9 min-w-0 flex-1 bg-transparent text-sm text-on-surface outline-none placeholder:text-on-surface-variant"
        />
        {search ? (
          <button
            type="button"
            aria-label="Xoá từ khoá"
            onClick={() => onSearchChange('')}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-hover"
          >
            <Icon name="close" className="text-[18px]" />
          </button>
        ) : null}
      </div>
      <span aria-hidden className="hidden h-6 w-px bg-outline/50 sm:block" />
      <div role="group" aria-label="Lọc theo trạng thái block" className="flex max-w-full gap-1 overflow-x-auto">
        {FILTER_OPTIONS.map((option) => {
          const active = option.status === status;
          const count = counts ? formatCount(option.count(counts)) : null;
          return (
            <button
              key={option.label}
              type="button"
              aria-pressed={active}
              onClick={() => onStatusChange(option.status)}
              className={cn(
                'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium outline-none transition-colors duration-150',
                'focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none',
                active
                  ? 'bg-surface text-primary shadow-card'
                  : 'text-on-surface-variant hover:bg-primary/10 hover:text-on-surface',
              )}
            >
              {option.label}
              {count === null ? null : (
                <span
                  className={cn(
                    'inline-flex h-[18px] min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-medium transition-colors duration-150',
                    active ? 'bg-primary text-on-primary' : 'bg-surface text-on-surface-variant',
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
