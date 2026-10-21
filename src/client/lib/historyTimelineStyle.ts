import type { ProductHistoryChange, WidgetBlockHistoryAction } from '@/shared/types/widget.js';

export type HistoryActionFilter = 'all' | 'added' | 'removed' | 'updated';

export const HISTORY_FILTER_LABELS: Record<HistoryActionFilter, string> = {
  all: 'Tất cả',
  added: 'Đã thêm',
  removed: 'Đã xóa',
  updated: 'Đã cập nhật',
};

export const HISTORY_ACTION_DOT: Record<WidgetBlockHistoryAction, string> = {
  removed: 'bg-[#e24b4a]',
  added: 'bg-[#1d9e75]',
  updated: 'bg-[#ef9f27]',
};

export const HISTORY_ACTION_BADGE: Record<
  WidgetBlockHistoryAction,
  { bg: string; text: string; label: string }
> = {
  removed: { bg: 'bg-[#fcebeb]', text: 'text-[#a32d2d]', label: 'Đã xóa' },
  added: { bg: 'bg-[#e1f5ee]', text: 'text-[#085041]', label: 'Đã thêm' },
  updated: { bg: 'bg-[#faeeda]', text: 'text-[#854f0b]', label: 'Đã cập nhật' },
};

export const HISTORY_CHANGE_DOT: Record<ProductHistoryChange['type'], string> = {
  product_removed: 'bg-[#e24b4a]',
  product_added: 'bg-[#1d9e75]',
  product_moved: 'bg-[#ef9f27]',
};

export const HISTORY_CHANGE_LABEL: Record<ProductHistoryChange['type'], string> = {
  product_removed: 'Xóa',
  product_added: 'Thêm',
  product_moved: 'Di chuyển',
};

export function filterHistoryByAction<T extends { action: WidgetBlockHistoryAction }>(
  items: T[],
  filter: HistoryActionFilter,
): T[] {
  if (filter === 'all') return items;
  return items.filter((it) => it.action === filter);
}
