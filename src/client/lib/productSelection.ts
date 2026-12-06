export function remainingProductSlots(max: number, current: number): number {
  return Math.max(0, max - current);
}

export function toggleProductSelection(selected: readonly string[], id: string, remaining: number): string[] {
  if (selected.includes(id)) return selected.filter((selectedId) => selectedId !== id);
  if (selected.length >= remaining) return [...selected];
  return [...selected, id];
}

export interface ProductRowLockInput {
  inBlock: boolean;
  selected: boolean;
  selectedCount: number;
  remaining: number;
  max: number;
}

export function productRowLockReason({ inBlock, selected, selectedCount, remaining, max }: ProductRowLockInput): string | null {
  if (inBlock) return 'Đã có trong block';
  if (selected || selectedCount < remaining) return null;
  return remaining === 0 ? `Block đã đủ ${max} sản phẩm` : `Đã chọn đủ ${remaining} chỗ còn lại`;
}

export function selectionSummary(selectedCount: number, remaining: number): string {
  return `${selectedCount} đã chọn · còn chỗ ${Math.max(0, remaining - selectedCount)}`;
}

export function confirmSelectionLabel(selectedCount: number): string {
  return selectedCount > 0 ? `Thêm ${selectedCount} sản phẩm` : 'Thêm sản phẩm';
}
