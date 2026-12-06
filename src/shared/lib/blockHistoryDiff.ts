import { computeProductHistoryChanges } from './blockHistoryProductDiff.js';
import { blockPayloadSlice } from './blockPersistSignature.js';
import { BlockSettingField, SETTING_CHANGED_TYPE } from '../constants/history.js';
import type { BlockSettingChange, BlockSettingValue, ProductHistoryChange } from '../types/widget.js';
import type { WidgetBlockRow } from '../types/widget.js';

export type BlockHistoryAction = 'added' | 'removed' | 'updated';

export type BlockHistoryEvent = {
  action: BlockHistoryAction;
  block_index: number;
  block_label: string;
  product_changes: ProductHistoryChange[];
  setting_changes: BlockSettingChange[];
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

const SETTING_FIELDS: readonly BlockSettingField[] = Object.values(BlockSettingField);

function settingValue(block: WidgetBlockRow, field: BlockSettingField): BlockSettingValue {
  switch (field) {
    case BlockSettingField.Title: {
      const title = (block.title ?? '').trim();
      return title || null;
    }
    case BlockSettingField.Position:
      return block.position;
    case BlockSettingField.DisplayType:
      return block.display_type;
    case BlockSettingField.GridDesktopCols:
      return block.grid_desktop_cols;
    case BlockSettingField.GridMobileCols:
      return block.grid_mobile_cols;
    case BlockSettingField.SliderDesktopCount:
      return block.slider_desktop_count;
    case BlockSettingField.SliderMobileCount:
      return block.slider_mobile_count;
    case BlockSettingField.GridGapPx:
      return block.grid_gap_px;
    default: {
      const unhandled: never = field;
      return unhandled;
    }
  }
}

export function computeBlockSettingChanges(before: WidgetBlockRow, after: WidgetBlockRow): BlockSettingChange[] {
  const changes: BlockSettingChange[] = [];
  for (const field of SETTING_FIELDS) {
    const from = settingValue(before, field);
    const to = settingValue(after, field);
    if (from !== to) changes.push({ type: SETTING_CHANGED_TYPE, field, from, to });
  }
  return changes;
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
        setting_changes: [],
      });
      continue;
    }
    if (blockSignatureAt(before, i) !== blockSignatureAt(after, i)) {
      events.push({
        action: 'updated',
        block_index: i,
        block_label: formatBlockLabel(i, after[i]?.title ?? null),
        product_changes: computeProductHistoryChanges(before[i], after[i]),
        setting_changes: computeBlockSettingChanges(before[i], after[i]),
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
      setting_changes: [],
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
