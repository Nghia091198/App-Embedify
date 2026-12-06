import { Icon } from '@/client/components/ui/Icon';
import { Select, SelectVariant, type SelectOption } from '@/client/components/ui/Select';
import { pageRange } from '@/client/lib/pageRange';
import { CONTENT_LIST_PAGE_SIZES } from '@/shared/constants/contentList';

interface ContentPagerProps {
  page: number;
  pageSize: number;
  itemCount: number;
  hasMore: boolean;
  onChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

const PAGER_BUTTON_CLASS =
  'inline-flex size-10 items-center justify-center rounded-full text-on-surface-variant hover:bg-hover disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent';

const SIZE_OPTIONS: readonly SelectOption[] = CONTENT_LIST_PAGE_SIZES.map((size) => ({ value: String(size), label: String(size) }));

export function ContentPager({ page, pageSize, itemCount, hasMore, onChange, onPageSizeChange }: ContentPagerProps) {
  const range = pageRange({ page, pageSize, itemCount });
  return (
    <nav aria-label="Phân trang" className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-outline-variant px-4 py-2">
      <div className="flex items-center gap-3 text-sm text-on-surface-variant">
        <span>Số dòng mỗi trang</span>
        <Select
          variant={SelectVariant.Compact}
          label="Số dòng mỗi trang"
          value={String(pageSize)}
          options={SIZE_OPTIONS}
          onChange={(value) => onPageSizeChange(Number(value))}
        />
      </div>
      <span className="flex-1" />
      <span aria-live="polite" className="text-sm text-on-surface-variant">
        {range ? `${range.from} – ${range.to}` : `Trang ${page}`}
      </span>
      <div className="flex">
        <button type="button" aria-label="Trang đầu" disabled={page <= 1} onClick={() => onChange(1)} className={PAGER_BUTTON_CLASS}>
          <Icon name="first_page" className="text-[24px]" />
        </button>
        <button type="button" aria-label="Trang trước" disabled={page <= 1} onClick={() => onChange(page - 1)} className={PAGER_BUTTON_CLASS}>
          <Icon name="chevron_left" className="text-[24px]" />
        </button>
        <button type="button" aria-label="Trang sau" disabled={!hasMore} onClick={() => onChange(page + 1)} className={PAGER_BUTTON_CLASS}>
          <Icon name="chevron_right" className="text-[24px]" />
        </button>
      </div>
    </nav>
  );
}
