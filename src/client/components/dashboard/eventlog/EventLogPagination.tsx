import { Icon } from '@/client/components/ui/Icon';
import { cn } from '@/client/lib/cn';
import { pageNumbers, totalPagesOf } from '@/client/lib/eventLogQuery';
import { pageRange } from '@/client/lib/pageRange';

const NAV_BUTTON_CLASS =
  'inline-flex size-10 items-center justify-center rounded-full text-on-surface-variant hover:bg-hover disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent';

interface EventLogPaginationProps {
  page: number;
  pageSize: number;
  total: number;
  itemCount: number;
  onChange: (page: number) => void;
}

export function EventLogPagination({ page, pageSize, total, itemCount, onChange }: EventLogPaginationProps) {
  const totalPages = totalPagesOf(total, pageSize);
  const range = pageRange({ page, pageSize, itemCount });
  return (
    <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-2">
      <span aria-live="polite" className="text-sm text-on-surface-variant">
        {range ? `${range.from} – ${range.to} / ${total} sự kiện` : `${total} sự kiện`}
      </span>
      <div className="flex items-center">
        <button type="button" aria-label="Trang trước" disabled={page <= 1} onClick={() => onChange(page - 1)} className={NAV_BUTTON_CLASS}>
          <Icon name="chevron_left" className="text-[24px]" />
        </button>
        {pageNumbers(page, totalPages).map((entry, index) =>
          entry === 'gap' ? (
            <span key={`gap-${index}`} aria-hidden className="inline-flex size-10 items-center justify-center text-on-surface-variant">
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              aria-label={`Trang ${entry}`}
              aria-current={entry === page ? 'page' : undefined}
              onClick={() => onChange(entry)}
              className={cn(
                'inline-flex size-10 items-center justify-center rounded-full text-sm font-medium',
                entry === page ? 'bg-primary text-on-primary' : 'text-on-surface hover:bg-hover',
              )}
            >
              {entry}
            </button>
          ),
        )}
        <button type="button" aria-label="Trang sau" disabled={page >= totalPages} onClick={() => onChange(page + 1)} className={NAV_BUTTON_CLASS}>
          <Icon name="chevron_right" className="text-[24px]" />
        </button>
      </div>
    </nav>
  );
}
