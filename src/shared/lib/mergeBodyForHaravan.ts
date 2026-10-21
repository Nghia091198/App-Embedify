import {
  collapseDuplicateMerchantTailAfterWidgets,
  collapseExactDuplicatePlainHtml,
} from './descriptionContentDedupe.js';
import {
  ensureHaravanDescriptionPassesStripHtml,
  stripDescCheckMarkup,
} from './haravanProductDescription.js';
import { dedupeHaravanIframeWidgetSections } from './haravanIframeWidgetDedupe.js';
import { renderBlockHtml } from './blockRenderer.js';
import { buildHaravanWidgetPlaceholderMarkup } from './haravanWidgetPlaceholder.js';
import type { WidgetBlockRow, WidgetContentType, WidgetPublicRenderFlags } from '../types/widget.js';
import { commentClose, commentOpen, EMBED_CLASS, EMBED_MARKER } from '../constants/embedContract.js';
import { escapeRegExp } from './regex.js';

/** HTML tĩnh (markup card/grid/slider) — Haravan lưu trong body. */
export const WG_WIDGET_START = commentOpen(EMBED_MARKER.WIDGET_BLOCKS);
export const WG_WIDGET_END = commentClose(EMBED_MARKER.WIDGET_BLOCKS);

/** Iframe tới app: load CSS/JS (Swiper) + render block qua API — chạy độc lập với theme. */
export const WG_IFRAME_START = commentOpen(EMBED_MARKER.IFRAME_WIDGET);
export const WG_IFRAME_END = commentClose(EMBED_MARKER.IFRAME_WIDGET);

const IFRAME_MARKER = escapeRegExp(EMBED_MARKER.IFRAME_WIDGET);
const STATIC_BLOCK = escapeRegExp(EMBED_CLASS.STATIC_BLOCK);
const STATIC_BLOCK_CLASS_ATTR = `class="${STATIC_BLOCK} ${STATIC_BLOCK}--(?:grid|slider)`;

/** `<!--wg:iframe-widget:N-->…<!--/wg:iframe-widget:N-->` */
const IFRAME_SECTION_NUMBERED_RE = new RegExp(
  `<!--${IFRAME_MARKER}:\\d+-->[\\s\\S]*?<!--/${IFRAME_MARKER}:\\d+-->\\s*`,
  'g',
);
/** Format cũ `<!--wg:iframe-widget-->` và format lỗi có hậu tố `:N` nằm NGOÀI comment. */
const IFRAME_SECTION_LEGACY_RE = new RegExp(
  `<!--${IFRAME_MARKER}-->(?::\\d+)?[\\s\\S]*?<!--/${IFRAME_MARKER}-->(?::\\d+)?\\s*`,
  'g',
);
const IFRAME_MARKER_PRESENT_RE = new RegExp(`<!--${IFRAME_MARKER}`, 'i');
const STATIC_BLOCK_OPEN_TAG_RE = new RegExp(`<div ${STATIC_BLOCK_CLASS_ATTR}"`, 'i');

const APP_MARKUP_PATTERNS: readonly RegExp[] = [
  IFRAME_MARKER_PRESENT_RE,
  new RegExp(escapeRegExp(WG_WIDGET_START), 'i'),
  new RegExp(`<!--${escapeRegExp(EMBED_MARKER.EMBED_V1_PREFIX)}`, 'i'),
  new RegExp(escapeRegExp(EMBED_CLASS.PLACEHOLDER), 'i'),
  new RegExp(escapeRegExp(EMBED_CLASS.EMBED_SLOT), 'i'),
  new RegExp(STATIC_BLOCK_CLASS_ATTR, 'i'),
  new RegExp(escapeRegExp(commentOpen(EMBED_MARKER.DESC_CHECK)), 'i'),
];

function stripByMarkers(html: string, start: string, end: string): string {
  const re = new RegExp(`${escapeRegExp(start)}[\\s\\S]*?${escapeRegExp(end)}\\s*`, 'g');
  return html.replace(re, '').trimEnd();
}

function positionRank(position: string): number {
  if (position === 'start') return 0;
  if (position === 'end') return 2;
  if (typeof position === 'string' && position.indexOf('after_p_') === 0) return 1;
  return 2;
}

function afterIndex(position: string): number {
  if (typeof position !== 'string' || position.indexOf('after_p_') !== 0) return Number.MAX_SAFE_INTEGER;
  const n = parseInt(position.replace('after_p_', ''), 10);
  return Number.isFinite(n) ? n : Number.MAX_SAFE_INTEGER;
}

export function sortBlocksForHaravanMerge(blocks: WidgetBlockRow[]): WidgetBlockRow[] {
  return blocks
    .slice()
    .sort((a, b) => {
      const ra = positionRank(a.position);
      const rb = positionRank(b.position);
      if (ra !== rb) return ra - rb;
      if (ra === 1) {
        const da = afterIndex(a.position);
        const db = afterIndex(b.position);
        if (da !== db) return da - db;
      }
      return (a.block_index ?? 0) - (b.block_index ?? 0);
    })
    .reverse();
}

export function stripWidgetBlocksSection(html: string): string {
  return stripByMarkers(html, WG_WIDGET_START, WG_WIDGET_END);
}

export function stripIframeWidgetSection(html: string): string {
  /**
   * Strip cả 3 format:
   *   1. Old: `<!--wg:iframe-widget-->...<!--/wg:iframe-widget-->`
   *   2. Bug-format (suffix ngoài comment): `<!--wg:iframe-widget-->:N...<!--/wg:iframe-widget-->:N`
   *   3. New: `<!--wg:iframe-widget:N-->...<!--/wg:iframe-widget:N-->` (có thể có dòng `<!--wg:embed:v1:…-->`)
   */
  let out = html ?? '';
  out = out.replace(IFRAME_SECTION_NUMBERED_RE, '');
  out = out.replace(IFRAME_SECTION_LEGACY_RE, '');
  return out.trimEnd();
}

/** Body Haravan còn placeholder / comment / block tĩnh do Embedify (DB có thể đã trống). */
export function hasHaravanWidgetMarkupInHtml(html: string): boolean {
  const s = html ?? '';
  if (!s.trim()) return false;
  return APP_MARKUP_PATTERNS.some((re) => re.test(s));
}

/** Xóa cả hai vùng do lần push trước (tĩnh + iframe) + anchor strip_html. */
export function stripAllHaravanWidgetSections(html: string): string {
  let out = stripWidgetBlocksSection(html ?? '');
  out = stripIframeWidgetSection(out);
  out = stripDescCheckMarkup(out);
  return out;
}

/**
 * Gỡ HTML block tĩnh (`.wg-block--grid|slider`) còn sót khi đã chuyển sang iframe placeholder.
 * Tránh storefront dup: Liquid in HTML tĩnh + snippet thay iframe.
 */
/** @param force — khi merge iframe: gỡ `.wg-block` tĩnh dù marker iframe đã bị strip trước đó. */
export function stripInlineStaticWgBlocks(html: string, force = false): string {
  if (!force && !IFRAME_MARKER_PRESENT_RE.test(html)) return html;
  let out = html ?? '';
  let pos = 0;
  const ranges: Array<{ start: number; end: number }> = [];
  while (pos < out.length) {
    const rel = out.slice(pos).search(STATIC_BLOCK_OPEN_TAG_RE);
    if (rel === -1) break;
    const start = pos + rel;
    const tagEnd = out.indexOf('>', start);
    if (tagEnd === -1) break;
    let depth = 1;
    let i = tagEnd + 1;
    while (i < out.length && depth > 0) {
      const nextOpen = out.indexOf('<div', i);
      const nextClose = out.indexOf('</div>', i);
      if (nextClose === -1) break;
      if (nextOpen !== -1 && nextOpen < nextClose) {
        depth++;
        i = nextOpen + 4;
      } else {
        depth--;
        i = nextClose + 6;
      }
    }
    if (depth === 0) {
      ranges.push({ start, end: i });
      pos = i;
    } else {
      pos = start + 1;
    }
  }
  for (let r = ranges.length - 1; r >= 0; r--) {
    out = out.slice(0, ranges[r].start) + out.slice(ranges[r].end);
  }
  return out.replace(/\n{3,}/g, '\n\n').trim();
}

function buildInlineWidgetHtml(blocks: WidgetBlockRow[], flags: WidgetPublicRenderFlags): string {
  const sorted = sortBlocksForHaravanMerge(blocks);
  const parts = sorted.map((b) =>
    renderBlockHtml({
      block_title: b.title,
      position: b.position,
      display_type: b.display_type,
      grid_desktop_cols: b.grid_desktop_cols,
      grid_mobile_cols: b.grid_mobile_cols,
      grid_gap_px: b.grid_gap_px,
      slider_desktop_count: b.slider_desktop_count,
      slider_mobile_count: b.slider_mobile_count,
      products: b.products_cache,
      enable_add_to_cart: flags.enable_add_to_cart,
      enable_quick_view: flags.enable_quick_view,
      show_price: flags.show_price,
      show_variants: flags.show_variants,
      show_quantity: flags.show_quantity,
      show_product_thumbs: flags.show_product_thumbs,
      product_thumb_count: flags.product_thumb_count,
      enable_contact: flags.enable_contact,
      contact_label: flags.contact_label,
      contact_url: flags.contact_url,
      product_link_base: flags.product_link_base,
    }),
  );
  return `${WG_WIDGET_START}\n${parts.join('\n')}\n${WG_WIDGET_END}`;
}

/**
 * Chèn `content` vào `html` tại vị trí `position` (`start` | `end` | `after_p_N`).
 * `after_p_N` = sau thẻ `</p>` thứ N (1-indexed). Không tìm thấy → append cuối.
 */
export {
  collapseDuplicateMerchantTailAfterWidgets,
  collapseExactDuplicatePlainHtml,
} from './descriptionContentDedupe.js';

function insertAtPosition(html: string, position: string, content: string): string {
  if (position === 'start') return `${content}\n${html}`;
  if (position === 'end' || !position) return `${html}\n${content}`;
  if (position.indexOf('after_p_') === 0) {
    const n = parseInt(position.replace('after_p_', ''), 10);
    if (!Number.isFinite(n) || n < 1) return `${html}\n${content}`;
    const re = /<\/p\s*>/gi;
    let count = 0;
    let m: RegExpExecArray | null;
    let insertAt = -1;
    while ((m = re.exec(html)) !== null) {
      count++;
      if (count === n) {
        insertAt = m.index + m[0].length;
        break;
      }
    }
    if (insertAt === -1) return `${html}\n${content}`;
    return `${html.slice(0, insertAt)}\n${content}\n${html.slice(insertAt)}`;
  }
  return `${html}\n${content}`;
}

/**
 * Body Haravan sau khi lưu:
 * - Có `appOrigin`: **mỗi block = 1** placeholder (`<!--wg:embed:v1:…-->` + `<div class="wg-block-placeholder">`); snippet thay bằng `widget-frame.html`.
 * - Không có origin: HTML tĩnh `wg:widget-blocks` ở cuối body (fallback).
 */
export function mergeHaravanBodyWithStaticBlocksAndWidgetFrame(
  bodyHtml: string,
  blocks: WidgetBlockRow[],
  opts: {
    flags: WidgetPublicRenderFlags;
    appOrigin: string;
    orgId: string;
    contentType: WidgetContentType;
    contentId: string;
    /** Article: Haravan blog id — iframe + API metafield cần khớp blog. */
    blogId?: string;
  },
): string {
  let base = dedupeHaravanIframeWidgetSections(bodyHtml ?? '');
  base = collapseDuplicateMerchantTailAfterWidgets(base);
  if (!opts.appOrigin) {
    base = stripAllHaravanWidgetSections(base);
    base = collapseExactDuplicatePlainHtml(base);
    if (blocks.length === 0) return base;
    const staticPart = buildInlineWidgetHtml(blocks, opts.flags);
    const trimmed = base.trim();
    const merged = trimmed ? `${trimmed}\n${staticPart}` : staticPart;
    const deduped = collapseDuplicateMerchantTailAfterWidgets(merged);
    return ensureHaravanDescriptionPassesStripHtml(deduped, true);
  }

  base = stripInlineStaticWgBlocks(base, true);
  base = stripAllHaravanWidgetSections(base);
  base = collapseExactDuplicatePlainHtml(base);
  if (blocks.length === 0) return base;

  /**
   * Thứ tự process để DOM cuối cùng đúng `block_index` ascending TRONG TỪNG vị trí:
   *   - `end` (append): iterate ascending bi → block sau xếp dưới block trước.
   *   - `after_p_N` (insert sau `</p>`): iterate **descending** bi (cùng N) — mỗi insert chèn giữa `</p>` và phần đã insert trước → desc insert ⇒ asc DOM. Process N lớn trước (giảm shift index).
   *   - `start` (prepend): iterate descending bi — desc prepend ⇒ asc DOM.
   *
   * Placeholder markup không chứa `</p>` nên không lệch index `after_p_N` sau insert. Process end → after_p → start.
   */
  const ordered = blocks.slice().sort((a, b) => {
    const ra = positionRank(a.position);
    const rb = positionRank(b.position);
    if (ra !== rb) return rb - ra;
    if (ra === 1) {
      const da = afterIndex(a.position);
      const db = afterIndex(b.position);
      if (da !== db) return db - da;
      return (b.block_index ?? 0) - (a.block_index ?? 0);
    }
    if (ra === 2) return (a.block_index ?? 0) - (b.block_index ?? 0);
    return (b.block_index ?? 0) - (a.block_index ?? 0);
  });

  let result = base.trim();
  ordered.forEach((block) => {
    const placeholder = buildHaravanWidgetPlaceholderMarkup(
      opts.appOrigin,
      opts.orgId,
      opts.contentType,
      opts.contentId,
      block.block_index,
      block.title,
      opts.blogId,
    );
    if (!placeholder) return;
    result = insertAtPosition(result, block.position, placeholder);
  });

  result = collapseDuplicateMerchantTailAfterWidgets(result);
  return ensureHaravanDescriptionPassesStripHtml(result, true);
}

/** Chỉ HTML tĩnh (preview / fallback). */
export function mergeBodyHtmlWithWidgetBlocks(
  bodyHtml: string,
  blocks: WidgetBlockRow[],
  flags: WidgetPublicRenderFlags,
): string {
  const base = stripAllHaravanWidgetSections(bodyHtml ?? '');
  if (blocks.length === 0) return base;
  const injected = buildInlineWidgetHtml(blocks, flags);
  const trimmed = base.trim();
  const merged = trimmed ? `${trimmed}\n${injected}` : injected;
  return ensureHaravanDescriptionPassesStripHtml(merged, true);
}
