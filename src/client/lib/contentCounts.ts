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

export function formatCount(value: number | null): string | null {
  return value === null ? null : value.toLocaleString('vi-VN');
}
