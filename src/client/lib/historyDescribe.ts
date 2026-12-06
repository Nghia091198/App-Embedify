import { positionLabel } from '@/client/lib/outlineModel';
import { BlockSettingField } from '@/shared/constants/history';
import type { BlockSettingChange, BlockSettingValue, HistoryItem, ProductHistoryChange } from '@/shared/types/widget';

export const HistoryChangeKind = {
  Add: 'add',
  Edit: 'edit',
  Delete: 'delete',
} as const;

export type HistoryChangeKind = (typeof HistoryChangeKind)[keyof typeof HistoryChangeKind];

export interface HistoryChangeLine {
  id: string;
  kind: HistoryChangeKind;
  text: string;
  chips: string[];
}

export const ADDED_PRODUCTS_TEXT_PREFIX = 'Thêm sản phẩm vào';
const EMPTY_VALUE = 'Trống';
const DISPLAY_TYPE_LABEL: Record<string, string> = { grid: 'Lưới', slider: 'Trượt' };
const DISPLAY_TYPE_PHRASE: Record<string, string> = { grid: 'lưới', slider: 'trượt' };

function blockName(item: HistoryItem): string {
  return `Block ${item.block_index + 1}`;
}

function textOf(value: BlockSettingValue): string {
  return value === null ? EMPTY_VALUE : String(value);
}

function pair(from: string, to: string): string {
  return `${from} → ${to}`;
}

function displayTypeLabel(value: BlockSettingValue): string {
  return typeof value === 'string' ? (DISPLAY_TYPE_LABEL[value] ?? value) : EMPTY_VALUE;
}

function displayTypePhrase(value: BlockSettingValue): string {
  return typeof value === 'string' ? (DISPLAY_TYPE_PHRASE[value] ?? value) : EMPTY_VALUE.toLowerCase();
}

function positionOf(value: BlockSettingValue): string {
  return typeof value === 'string' ? positionLabel(value) : EMPTY_VALUE;
}

function describeSetting(change: BlockSettingChange, block: string): Pick<HistoryChangeLine, 'text' | 'chips'> {
  const { field, from, to } = change;
  switch (field) {
    case BlockSettingField.Title:
      return { text: `Đổi tiêu đề ${block}`, chips: [pair(textOf(from), textOf(to))] };
    case BlockSettingField.Position:
      return {
        text: `Chuyển ${block} tới ${positionOf(to).toLowerCase()}`,
        chips: [pair(positionOf(from), positionOf(to))],
      };
    case BlockSettingField.DisplayType:
      return {
        text: `Đổi ${block} từ ${displayTypePhrase(from)} sang ${displayTypePhrase(to)}`,
        chips: [pair(displayTypeLabel(from), displayTypeLabel(to))],
      };
    case BlockSettingField.GridDesktopCols:
      return { text: `Đổi số cột trên máy tính của ${block}`, chips: [pair(textOf(from), textOf(to))] };
    case BlockSettingField.GridMobileCols:
      return { text: `Đổi số cột trên điện thoại của ${block}`, chips: [pair(textOf(from), textOf(to))] };
    case BlockSettingField.SliderDesktopCount:
      return { text: `Đổi số sản phẩm trượt trên máy tính của ${block}`, chips: [pair(textOf(from), textOf(to))] };
    case BlockSettingField.SliderMobileCount:
      return { text: `Đổi số sản phẩm trượt trên điện thoại của ${block}`, chips: [pair(textOf(from), textOf(to))] };
    case BlockSettingField.GridGapPx:
      return {
        text: `Đổi khoảng cách giữa các sản phẩm của ${block}`,
        chips: [pair(`${textOf(from)}px`, `${textOf(to)}px`)],
      };
    default: {
      const unhandled: never = field;
      return unhandled;
    }
  }
}

function productTitles(changes: ProductHistoryChange[], type: ProductHistoryChange['type']): string[] {
  return changes.filter((change) => change.type === type).map((change) => change.product_title);
}

function movedChips(changes: ProductHistoryChange[]): string[] {
  return changes
    .filter((change) => change.type === 'product_moved')
    .map((change) =>
      change.from_index !== undefined && change.to_index !== undefined
        ? `${change.product_title}: ${pair(String(change.from_index), String(change.to_index))}`
        : change.product_title,
    );
}

function describeUpdated(item: HistoryItem): Omit<HistoryChangeLine, 'id'>[] {
  const block = blockName(item);
  const lines: Omit<HistoryChangeLine, 'id'>[] = item.setting_changes.map((change) => ({
    kind: HistoryChangeKind.Edit,
    ...describeSetting(change, block),
  }));
  const added = productTitles(item.product_changes, 'product_added');
  const removed = productTitles(item.product_changes, 'product_removed');
  const moved = movedChips(item.product_changes);
  if (added.length) lines.push({ kind: HistoryChangeKind.Add, text: `${ADDED_PRODUCTS_TEXT_PREFIX} ${block}`, chips: added });
  if (removed.length) lines.push({ kind: HistoryChangeKind.Delete, text: `Gỡ sản phẩm khỏi ${block}`, chips: removed });
  if (moved.length) lines.push({ kind: HistoryChangeKind.Edit, text: `Đổi thứ tự sản phẩm trong ${block}`, chips: moved });
  if (!lines.length) lines.push({ kind: HistoryChangeKind.Edit, text: `Cập nhật ${block}`, chips: [] });
  return lines;
}

function describeAddedOrRemoved(item: HistoryItem): Omit<HistoryChangeLine, 'id'>[] {
  const block = blockName(item);
  if (item.action === 'removed') return [{ kind: HistoryChangeKind.Delete, text: `Xoá ${block}`, chips: [] }];
  const count = productTitles(item.product_changes, 'product_added').length;
  return [
    {
      kind: HistoryChangeKind.Add,
      text: `Thêm ${block}`,
      chips: count > 0 ? [`${count} sản phẩm`] : [],
    },
  ];
}

export function describeHistoryItem(item: HistoryItem): HistoryChangeLine[] {
  const lines = item.action === 'updated' ? describeUpdated(item) : describeAddedOrRemoved(item);
  return lines.map((line, index) => ({ ...line, id: `${item.id}:${index}` }));
}
