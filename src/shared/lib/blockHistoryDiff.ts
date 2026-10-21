import { computeProductHistoryChanges } from './blockHistoryProductDiff.js';
import { blockPayloadSlice } from './blockPersistSignature.js';
import type { ProductHistoryChange } from '../types/widget.js';
import type { WidgetBlockRow } from '../types/widget.js';

export type BlockHistoryAction = 'added' | 'removed' | 'updated';

export type BlockHistoryEvent = {
  action: BlockHistoryAction;
  block_index: number;
  block_label: string;
  product_changes: ProductHistoryChange[];
};

/** Nhãn hiển thị trong lịch sử — ưu tiên title, không thì "Block sản phẩm N". */
export function formatBlockLabel(blockIndex: number, title: string | null | undefined): string {
  const t = (title ?? '').trim();
  if (t) return t;
  return `Block sản phẩm ${blockIndex + 1}`;
}

function blockSignatureAt(blocks: WidgetBlockRow[], index: number): string {
  const b = blocks[index];
  if (!b) return '';
  return JSON.stringify(blockPayloadSlice(b, index));
}

/**
 * So sánh theo thứ tự mảng (0..n-1) — khớp cách client gửi `block_index: i` khi lưu.
 */
export function computeBlockSaveEvents(before: WidgetBlockRow[], after: WidgetBlockRow[]): BlockHistoryEvent[] {
  const events: BlockHistoryEvent[] = [];
  const beforeLen = before.length;
  const afterLen = after.length;

  for (let i = 0; i < afterLen; i++) {
    if (i >= beforeLen) {
      const afterBlock = after[i];
      events.push({
        action: 'added',
        block_index: i,
        block_label: formatBlockLabel(i, afterBlock?.title ?? null),
        product_changes: computeProductHistoryChanges(undefined, afterBlock),
      });
      continue;
    }
    if (blockSignatureAt(before, i) !== blockSignatureAt(after, i)) {
      events.push({
        action: 'updated',
        block_index: i,
        block_label: formatBlockLabel(i, after[i]?.title ?? null),
        product_changes: computeProductHistoryChanges(before[i], after[i]),
      });
    }
  }

  for (let i = afterLen; i < beforeLen; i++) {
    const beforeBlock = before[i];
    events.push({
      action: 'removed',
      block_index: i,
      block_label: formatBlockLabel(i, beforeBlock?.title ?? null),
      product_changes: computeProductHistoryChanges(beforeBlock, undefined),
    });
  }

  return events;
}

/** Cụm động từ trong câu lịch sử (font-weight 400 trên UI). */
export function getBlockHistoryActionPhrase(action: BlockHistoryAction): string {
  if (action === 'added') return 'đã thêm';
  if (action === 'removed') return 'đã xóa';
  return 'đã cập nhật';
}

export function formatBlockHistoryMessage(
  contentTitle: string,
  action: BlockHistoryAction,
  blockLabel: string,
): string {
  const name = contentTitle.trim() || 'Nội dung';
  return `${name} ${getBlockHistoryActionPhrase(action)} ${blockLabel}`;
}

export function blockHistoryMessageParts(
  contentTitle: string,
  action: BlockHistoryAction,
  blockLabel: string,
): { contentTitle: string; actionPhrase: string; blockLabel: string } {
  return {
    contentTitle: contentTitle.trim() || 'Nội dung',
    actionPhrase: getBlockHistoryActionPhrase(action),
    blockLabel,
  };
}
