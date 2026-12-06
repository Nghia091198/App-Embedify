import { contentTypeLabel } from '../../../../shared/constants/contentType.js';
import { eventDetailText, eventKindLabel, formatLocalDateTime } from '../../../../shared/lib/trackingLabels.js';
import type { TrackingEventItem } from '../../../../shared/types/trackingReport.js';

const BYTE_ORDER_MARK = '\uFEFF';
const LINE_BREAK = '\r\n';
const FORMULA_START_RE = /^[=+\-@\t\r]/;
const NEEDS_QUOTES_RE = /[",\r\n]/;

export const EVENTS_CSV_HEADER = [
  'Thời gian',
  'Sự kiện',
  'Sản phẩm',
  'Mã sản phẩm',
  'Phân loại',
  'Số lượng',
  'Nội dung',
  'Mã nội dung',
  'Loại nội dung',
  'Block',
  'Chi tiết',
  'Mã sự kiện',
] as const;

export function csvCell(value: string | number | null): string {
  if (value === null) return '';
  const text = String(value);
  const safe = typeof value === 'string' && FORMULA_START_RE.test(text) ? `'${text}` : text;
  return NEEDS_QUOTES_RE.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function buildEventsCsv(items: readonly TrackingEventItem[], timeZone: string): string {
  const lines = [EVENTS_CSV_HEADER.map(csvCell).join(',')];
  for (const item of items) {
    lines.push(
      [
        formatLocalDateTime(item.occurred_at, timeZone),
        eventKindLabel(item.type),
        item.product_title,
        item.product_id,
        item.variant_title,
        item.quantity,
        item.content_title,
        item.content_id,
        contentTypeLabel(item.content_type),
        item.block_index + 1,
        eventDetailText(item, timeZone),
        item.event_id,
      ]
        .map(csvCell)
        .join(','),
    );
  }
  return `${BYTE_ORDER_MARK}${lines.join(LINE_BREAK)}${LINE_BREAK}`;
}
