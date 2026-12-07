import { Pagination } from '@/client/components/ui/Pagination';
import { totalPagesOf } from '@/client/lib/pageRange';

interface EventLogPaginationProps {
  page: number;
  pageSize: number;
  total: number;
  itemCount: number;
  onChange: (page: number) => void;
}

export function EventLogPagination({ page, pageSize, total, itemCount, onChange }: EventLogPaginationProps) {
  return (
    <Pagination
      page={page}
      pageSize={pageSize}
      itemCount={itemCount}
      total={total}
      hasMore={page < totalPagesOf(total, pageSize)}
      onChange={onChange}
    />
  );
}
