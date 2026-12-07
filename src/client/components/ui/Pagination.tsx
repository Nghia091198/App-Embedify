import { Icon } from '@/client/components/ui/Icon';
import { Select, SelectVariant, type SelectOption } from '@/client/components/ui/Select';
import { cn } from '@/client/lib/cn';
import { pageNumbers, pageRange, totalPagesOf } from '@/client/lib/pageRange';

const PAGE_BUTTON_CLASS =
  'inline-flex size-10 items-center justify-center rounded-lg border text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';
const IDLE_BUTTON_CLASS = 'border-outline-variant bg-surface text-on-surface hover:bg-hover';
const ARROW_BUTTON_CLASS = cn(
  PAGE_BUTTON_CLASS,
  IDLE_BUTTON_CLASS,
  'disabled:cursor-not-allowed disabled:text-on-surface-variant disabled:opacity-40 disabled:hover:bg-surface',
);

interface PageSizeControl {
  value: number;
  options: readonly number[];
  onChange: (pageSize: number) => void;
}

interface PaginationProps {
  page: number;
  pageSize: number;
  itemCount: number;
  total: number | null;
  hasMore: boolean;
  onChange: (page: number) => void;
  pageSizeControl?: PageSizeControl;
}

function visiblePages(page: number, pageSize: number, total: number | null, hasMore: boolean) {
  const lastPage = total === null ? (hasMore ? page + 1 : page) : Math.max(totalPagesOf(total, pageSize), page);
  return pageNumbers(page, lastPage);
}

function pageSizeOptions(options: readonly number[]): SelectOption[] {
  return options.map((size) => ({ value: String(size), label: `${size} / trang` }));
}

export function Pagination({ page, pageSize, itemCount, total, hasMore, onChange, pageSizeControl }: PaginationProps) {
  const range = pageRange({ page, pageSize, itemCount });
  return (
    <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant px-5 py-3">
      <p aria-live="polite" className="text-sm text-on-surface-variant">
        {range ? (
          <>
            Hiện{' '}
            <strong className="font-bold text-on-surface">
              {range.from}–{range.to}
            </strong>
          </>
        ) : (
          <>
            Trang <strong className="font-bold text-on-surface">{page}</strong>
          </>
        )}
        {total !== null ? (
          <>
            {' / '}
            <strong className="font-bold text-on-surface">{total.toLocaleString('vi-VN')}</strong>
          </>
        ) : null}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-label="Trang trước" disabled={page <= 1} onClick={() => onChange(page - 1)} className={ARROW_BUTTON_CLASS}>
          <Icon name="chevron_left" className="text-[22px]" />
        </button>
        {visiblePages(page, pageSize, total, hasMore).map((entry, index) =>
          entry === 'gap' ? (
            <span key={`gap-${index}`} aria-hidden className="inline-flex size-10 items-center justify-center text-sm text-on-surface-variant">
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              aria-label={`Trang ${entry}`}
              aria-current={entry === page ? 'page' : undefined}
              onClick={() => onChange(entry)}
              className={cn(PAGE_BUTTON_CLASS, entry === page ? 'border-primary bg-primary text-on-primary' : IDLE_BUTTON_CLASS)}
            >
              {entry}
            </button>
          ),
        )}
        <button type="button" aria-label="Trang sau" disabled={!hasMore} onClick={() => onChange(page + 1)} className={ARROW_BUTTON_CLASS}>
          <Icon name="chevron_right" className="text-[22px]" />
        </button>
        {pageSizeControl ? (
          <Select
            variant={SelectVariant.Compact}
            label="Số dòng mỗi trang"
            value={String(pageSizeControl.value)}
            options={pageSizeOptions(pageSizeControl.options)}
            onChange={(value) => pageSizeControl.onChange(Number(value))}
            className="ml-2"
          />
        ) : null}
      </div>
    </nav>
  );
}
