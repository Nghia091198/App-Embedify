import { Pagination } from '@/client/components/ui/Pagination';
import { CONTENT_LIST_MAX_PAGE, CONTENT_LIST_PAGE_SIZES } from '@/shared/constants/contentList';

interface ContentPagerProps {
  page: number;
  pageSize: number;
  itemCount: number;
  total: number | null;
  hasMore: boolean;
  onChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

export function ContentPager({ page, pageSize, itemCount, total, hasMore, onChange, onPageSizeChange }: ContentPagerProps) {
  return (
    <Pagination
      page={page}
      pageSize={pageSize}
      itemCount={itemCount}
      total={total}
      hasMore={hasMore}
      onChange={onChange}
      maxPage={CONTENT_LIST_MAX_PAGE}
      pageSizeControl={{ value: pageSize, options: CONTENT_LIST_PAGE_SIZES, onChange: onPageSizeChange }}
    />
  );
}
