import { ContentBlockStatus } from '@/shared/constants/contentStatus';
import type { ContentCountsEntry } from '@/shared/types/adminApi';

export interface FilterCounts {
  all: number | null;
  configured: number;
  empty: number | null;
}

export function filterCountsOf(entry: ContentCountsEntry | undefined): FilterCounts | null {
  if (!entry) return null;
  const { total, configured } = entry;
  return {
    all: total,
    configured,
    empty: total === null ? null : Math.max(0, total - configured),
  };
}

export function listTotalOf(counts: FilterCounts | null, status: ContentBlockStatus | undefined): number | null {
  if (!counts) return null;
  switch (status) {
    case ContentBlockStatus.Configured:
      return counts.configured;
    case ContentBlockStatus.Empty:
      return counts.empty;
    case undefined:
      return counts.all;
    default: {
      const unhandled: never = status;
      return unhandled;
    }
  }
}

interface ContentListTotalInput {
  page: number;
  pageSize: number;
  itemCount: number;
  hasMore: boolean;
  searching: boolean;
  counts: FilterCounts | null;
  status: ContentBlockStatus | undefined;
}

export function contentListTotal({ page, pageSize, itemCount, hasMore, searching, counts, status }: ContentListTotalInput): number | null {
  const shownUntil = (page - 1) * pageSize + itemCount;
  if (!hasMore) return shownUntil;
  if (searching) return null;
  const counted = listTotalOf(counts, status);
  return counted !== null && counted > shownUntil ? counted : null;
}

export function formatCount(value: number | null): string | null {
  return value === null ? null : value.toLocaleString('vi-VN');
}
