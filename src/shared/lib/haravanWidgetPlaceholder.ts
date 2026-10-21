import type { WidgetContentType } from '../types/widget.js';
import { requiresBlogId } from '../constants/contentType.js';
import {
  EMBED_CLASS,
  EMBED_DATA_ATTR,
  EMBED_MARKER,
  iframeWidgetEnd,
  iframeWidgetStart,
} from '../constants/embedContract.js';
import { base64UrlToUtf8, utf8ToBase64Url } from './base64url.js';

/** Comment ngay sau `<!--wg:iframe-widget:N-->` — Haravan thường giữ comment khi strip `data-*` trên phần tử. */
export const WG_EMBED_COMMENT_PREFIX = EMBED_MARKER.EMBED_V1_PREFIX;

/**
 * `<p>` editable trước/sau block — tách dòng với đoạn văn, tránh text đè lên skin.
 * Snippet storefront gỡ `.wg-editor-caret` sau khi thay iframe.
 */
export const WG_EDITOR_CARET_BEFORE_PLACEHOLDER =
  `<p class="${EMBED_CLASS.EDITOR_CARET} ${EMBED_CLASS.EDITOR_CARET}--before" data-mce-bogus="1"><br data-mce-bogus="1" /></p>`;

export const WG_EDITOR_CARET_AFTER_PLACEHOLDER =
  `<p class="${EMBED_CLASS.EDITOR_CARET} ${EMBED_CLASS.EDITOR_CARET}--after" data-mce-bogus="1"><br data-mce-bogus="1" /></p>`;

export type HaravanWidgetEmbedPayloadV1 = {
  v: 1;
  app: string;
  org: string;
  ct: WidgetContentType;
  cid: string;
  bi: number;
  bid?: string;
};

function escapeHtmlAttr(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;');
}

function escapeSvgText(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function truncateLabel(s: string, max: number): string {
  const t = s.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

/** Nội dung skin SVG (rect, icon, text). */
function widgetPlaceholderSvgContent(title: string, subtitle: string): string {
  const titleLine = escapeSvgText(truncateLabel(title, 52));
  const subLine = escapeSvgText(truncateLabel(subtitle, 64));
  return (
    `<rect x="1" y="1" width="598" height="70" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5" stroke-dasharray="6 4"/>` +
    `<circle cx="36" cy="36" r="18" fill="#e2e8f0"/>` +
    `<path fill="#64748b" d="M28 34h4l2-3h8l2 3h4c1.1 0 2 .9 2 2v10c0 1.1-.9 2-2 2H28c-1.1 0-2-.9-2-2V36c0-1.1.9-2 2-2zm8-1a5 5 0 100 10 5 5 0 000-10z"/>` +
    `<text x="68" y="32" fill="#475569" font-family="system-ui,-apple-system,sans-serif" font-size="14" font-weight="600">${titleLine}</text>` +
    `<text x="68" y="50" fill="#94a3b8" font-family="system-ui,-apple-system,sans-serif" font-size="12">${subLine}</text>`
  );
}

/** Data URI SVG — skin `<img>` trong editor; TinyMCE coi là khối nguyên vẹn. */
export function buildWidgetPlaceholderSvgDataUri(title: string, subtitle: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="72" viewBox="0 0 600 72" role="img" aria-hidden="true">` +
    widgetPlaceholderSvgContent(title, subtitle) +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function encodeHaravanWidgetEmbedPayload(p: {
  app: string;
  org: string;
  ct: WidgetContentType;
  cid: string;
  bi: number;
  bid?: string;
}): string {
  const obj: HaravanWidgetEmbedPayloadV1 = {
    v: 1,
    app: p.app.trim().replace(/\/$/, ''),
    org: p.org,
    ct: p.ct,
    cid: p.cid,
    bi: p.bi,
    ...(p.bid?.trim() ? { bid: p.bid.trim() } : {}),
  };
  return utf8ToBase64Url(JSON.stringify(obj));
}

export function decodeHaravanWidgetEmbedPayload(b64: string): HaravanWidgetEmbedPayloadV1 | null {
  try {
    const o = JSON.parse(base64UrlToUtf8(b64)) as HaravanWidgetEmbedPayloadV1;
    if (o.v !== 1 || typeof o.app !== 'string' || !o.app.trim()) return null;
    if (typeof o.org !== 'string' || !o.org) return null;
    if (!o.ct || !o.cid) return null;
    if (typeof o.bi === 'string' && /^\d+$/.test(o.bi)) o.bi = parseInt(o.bi, 10);
    if (typeof o.bi !== 'number' || !Number.isFinite(o.bi)) return null;
    return o;
  } catch {
    return null;
  }
}

/**
 * HTML placeholder đẩy lên Haravan body_html.
 * - Skin: `<img src="data:image/svg+xml,...">` trong `div.wg-widget-embed` (slot bọc ngoài).
 * - Storefront: snippet thay img bằng iframe `widget-frame.html`, rồi unwrap slot.
 * - Comment `wg:embed:v1:` — khi `data-wg-*` bị strip.
 */
export function buildHaravanWidgetPlaceholderMarkup(
  appOrigin: string,
  orgId: string,
  contentType: WidgetContentType,
  contentId: string,
  blockIndex: number,
  blockTitle: string | null,
  blogId: string | undefined,
): string {
  const baseUrl = appOrigin.trim().replace(/\/$/, '');
  if (!baseUrl) return '';

  const label = blockTitle?.trim()
    ? blockTitle.trim()
    : blockIndex > 0
      ? `Block sản phẩm #${blockIndex + 1}`
      : 'Block sản phẩm';

  const subtitle = 'Hiển thị sản phẩm trên website khi xuất bản';

  const payload = encodeHaravanWidgetEmbedPayload({
    app: baseUrl,
    org: orgId,
    ct: contentType,
    cid: contentId,
    bi: blockIndex,
    bid: blogId?.trim() || undefined,
  });

  const dataAttrs = [
    `${EMBED_DATA_ATTR.BLOCK_INDEX}="${blockIndex}"`,
    `${EMBED_DATA_ATTR.APP}="${escapeHtmlAttr(baseUrl)}"`,
    `${EMBED_DATA_ATTR.CONTENT_TYPE}="${escapeHtmlAttr(contentType)}"`,
    `${EMBED_DATA_ATTR.CONTENT_ID}="${escapeHtmlAttr(contentId)}"`,
    `${EMBED_DATA_ATTR.ORG}="${escapeHtmlAttr(orgId)}"`,
    requiresBlogId(contentType) && blogId?.trim()
      ? `${EMBED_DATA_ATTR.BLOG_ID}="${escapeHtmlAttr(blogId.trim())}"`
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  const embedComment = `<!--${WG_EMBED_COMMENT_PREFIX}${payload}-->`;
  const ariaLabel = escapeHtmlAttr(`${label} — ${subtitle}`);
  const svgSrc = buildWidgetPlaceholderSvgDataUri(label, subtitle);

  const img =
    `<img class="${EMBED_CLASS.PLACEHOLDER} ${EMBED_CLASS.PLACEHOLDER_SKIN} mceItemNoResize" ${dataAttrs} ` +
    `src="${svgSrc}" alt="${ariaLabel}" width="600" height="72" ` +
    `data-mce-resize="false" ` +
    `style="display:block;clear:both;width:100%;max-width:640px;height:auto;margin:0;border:0;vertical-align:top;" />`;

  const startTag = iframeWidgetStart(blockIndex);
  const endTag = iframeWidgetEnd(blockIndex);
  const slot =
    `<div class="${EMBED_CLASS.EMBED_SLOT}" contenteditable="false" ` +
    `style="display:block;clear:both;width:100%;max-width:640px;margin:12px 0;">` +
    img +
    `</div>`;

  return (
    `${startTag}\n${embedComment}\n` +
    `${WG_EDITOR_CARET_BEFORE_PLACEHOLDER}\n` +
    `${slot}\n` +
    `${WG_EDITOR_CARET_AFTER_PLACEHOLDER}\n` +
    `${endTag}`
  );
}
