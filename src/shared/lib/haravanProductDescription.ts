/**
 * Haravan theme thường gate mô tả bằng:
 *   assign checkDescript = product.description | strip_html
 *   if checkDescript.size > 0 → render .description-productdetail
 *
 * Một số theme còn bọc ngoài: if product.description != blank … else "Chưa có mô tả".
 * HTML chỉ widget (comment, img, ZWSP) có thể bị coi là blank dù block vẫn render qua body_html.
 */
import {
  commentClose,
  commentOpen,
  EMBED_CLASS,
  EMBED_COMMENT_START,
  EMBED_DATA_ATTR,
  EMBED_MARKER,
} from '../constants/embedContract.js';
import { escapeRegExp } from './regex.js';

export const WG_DESC_CHECK_START = commentOpen(EMBED_MARKER.DESC_CHECK);
export const WG_DESC_CHECK_END = commentClose(EMBED_MARKER.DESC_CHECK);

/**
 * Ký tự `.` ẩn — pass `!= blank` (có HTML) và `strip_html` (còn text).
 * Không dùng ZWSP đơn thuần (Haravan có thể coi là blank).
 */
export const WG_DESC_CHECK_MARKUP =
  `${WG_DESC_CHECK_START}<p class="${EMBED_CLASS.DESC_CHECK}" aria-hidden="true" ${EMBED_DATA_ATTR.DESC_CHECK}="1" ` +
  `style="margin:0;padding:0;font-size:0;line-height:0;height:0;overflow:hidden;opacity:0;color:transparent">.</p>` +
  `${WG_DESC_CHECK_END}`;

const DESC_CHECK_BLOCK_RE = new RegExp(
  `${escapeRegExp(WG_DESC_CHECK_START)}[\\s\\S]*?${escapeRegExp(WG_DESC_CHECK_END)}\\s*`,
  'g',
);

export function stripDescCheckMarkup(html: string): string {
  return html.replace(DESC_CHECK_BLOCK_RE, '').trimEnd();
}

/** Xấp xỉ Liquid `strip_html` (Haravan/Shopify) — dùng test & kiểm tra merchant text. */
export function approximateLiquidStripHtml(html: string): string {
  let out = html ?? '';
  out = out.replace(/<!--[\s\S]*?-->/g, '');
  out = out.replace(/<script[\s\S]*?<\/script>/gi, '');
  out = out.replace(/<style[\s\S]*?<\/style>/gi, '');
  out = out.replace(/<[^>]+>/g, '');
  out = out.replace(/&nbsp;/gi, '\u00A0');
  out = out.replace(/&#8203;/gi, '\u200B');
  out = out.replace(/&[#\dA-Za-z]+;/g, '');
  return out.replace(/\s+/g, ' ').trim();
}

/** Xấp xỉ `product.description == blank` khi chỉ còn markup widget. */
export function approximateHaravanDescriptionIsBlank(html: string): boolean {
  const raw = String(html ?? '').trim();
  if (!raw) return true;
  return approximateLiquidStripHtml(raw).length === 0;
}

/**
 * `body_plain` — một số theme/Liquid dùng plain text cho `product.description != blank`.
 * Khi chỉ có widget: gửi `.` để không rơi nhánh "Chưa có mô tả".
 */
export function buildHaravanProductBodyPlain(mergedHtml: string): string | null {
  const merchant = approximateLiquidStripHtml(stripDescCheckMarkup(mergedHtml));
  // Chỉ set body_plain khi body gần như "widget-only" để tránh theme render trùng nội dung
  // (nhiều theme có thể dùng cả body_html và body_plain ở các vùng khác nhau).
  if (merchant.length > 0) return null;
  const hasWidget =
    mergedHtml.includes(EMBED_CLASS.PLACEHOLDER) ||
    mergedHtml.includes(EMBED_COMMENT_START) ||
    mergedHtml.includes(EMBED_MARKER.WIDGET_BLOCKS);
  if (!hasWidget) return null;
  return '.';
}

/**
 * Giá trị `body_plain` gửi lên Haravan khi PUT product.
 *
 * RULE:
 * - Widget-only (không có merchant text) → '.' để theme pass blank/strip_html check
 * - Có merchant text trong body_html → KHÔNG thay đổi body_plain
 *   Lý do: một số theme render body_plain ở vùng khác (meta desc, tab phụ, rich snippet).
 *   Set '' có thể gây blank ở vùng đó, KHÔNG fix được dup vì theme đọc body_html riêng.
 *   Việc dedupe dup trong body_html đã được xử lý ở mergeHaravanBodyWithStaticBlocksAndWidgetFrame.
 * - Không có widget và không có merchant → giữ nguyên existingBodyPlain
 */
export function resolveHaravanProductBodyPlainForPut(
  mergedHtml: string,
  existingBodyPlain?: string | null,
): string {
  const widgetOnly = buildHaravanProductBodyPlain(mergedHtml);
  if (widgetOnly != null) return widgetOnly;
  return typeof existingBodyPlain === 'string' ? existingBodyPlain : '';
}

/**
 * Khi body chỉ còn widget (không có mô tả merchant), chèn anchor để theme pass `strip_html` + `blank`.
 * Không chèn `<hr>` — tránh kích hoạt nhầm rule split `{` `}` + `<hr>` của theme.
 */
export function ensureHaravanDescriptionPassesStripHtml(
  bodyHtml: string,
  hasWidgetBlocks: boolean,
): string {
  if (!hasWidgetBlocks) return bodyHtml;
  const trimmed = bodyHtml.trim();
  if (!trimmed) return WG_DESC_CHECK_MARKUP;

  const withoutDescCheck = stripDescCheckMarkup(trimmed);
  const textOnly = approximateLiquidStripHtml(withoutDescCheck);
  if (textOnly.length > 0) return trimmed;

  if (trimmed.indexOf(WG_DESC_CHECK_START) !== -1) return trimmed;
  return `${WG_DESC_CHECK_MARKUP}\n${trimmed}`;
}
