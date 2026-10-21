import type { WidgetBlockHistoryAction } from '@/shared/types/widget';

export function historyActionBadgeLabel(action: WidgetBlockHistoryAction): string {
  if (action === 'added') return 'Đã thêm';
  if (action === 'removed') return 'Đã xóa';
  return 'Đã cập nhật';
}

export function historyActionBadgeClass(action: WidgetBlockHistoryAction): string {
  if (action === 'added') {
    return 'bg-[#e1f5ee] text-[#085041]';
  }
  if (action === 'removed') {
    return 'bg-[#fcebeb] text-[#a32d2d]';
  }
  return 'bg-[#faeeda] text-[#854f0b]';
}
