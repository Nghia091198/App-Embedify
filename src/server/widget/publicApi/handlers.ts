import type { NextFunction, Request, Response } from 'express';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { isMissingBlogId, parseContentType, requiresBlogId } from '../../../shared/constants/contentType.js';
import { renderBlockHtml } from '../../../shared/lib/blockRenderer.js';
import { resolveWidgetFontFamily } from '../../../shared/lib/widgetFont.js';
import type { WidgetBlockRow, WidgetConfigParsed, WidgetPublicRenderFlags } from '../../../shared/types/widget.js';
import { listBlocksForContent } from '../../db/widgetBlocks.js';
import { getWidgetConfigParsed } from '../../db/widgetConfig.js';
import { sendError } from '../../lib/http/sendError.js';
import { logger } from '../../lib/logger.js';
import { noStore } from '../http.js';
import { productLinkBaseForOrg, publicFlags } from '../renderFlags.js';

/**
 * Endpoint PUBLIC cho iframe widget-frame.html trên storefront (không có session).
 * Shape response là hợp đồng với các shop đang chạy — chỉ THÊM field, không đổi/xoá.
 */

export function corsWidgetPublic(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}

/** Preflight cho proxy thêm giỏ hàng (iframe domain app → server app → storefront /cart/add.js). */
export function cartAddPreflight(_req: Request, res: Response): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Max-Age', '86400');
  res.status(204).end();
}

function toPublicBlock(row: WidgetBlockRow, flags: WidgetPublicRenderFlags) {
  return {
    block_index: row.block_index,
    title: row.title,
    product_ids: row.product_ids,
    grid_desktop_cols: row.grid_desktop_cols,
    grid_mobile_cols: row.grid_mobile_cols,
    grid_gap_px: row.grid_gap_px,
    position: row.position,
    display_type: row.display_type,
    slider_desktop_count: row.slider_desktop_count,
    slider_mobile_count: row.slider_mobile_count,
    html: renderBlockHtml({
      block_title: row.title,
      position: row.position,
      display_type: row.display_type,
      grid_desktop_cols: row.grid_desktop_cols,
      grid_mobile_cols: row.grid_mobile_cols,
      grid_gap_px: row.grid_gap_px,
      slider_desktop_count: row.slider_desktop_count,
      slider_mobile_count: row.slider_mobile_count,
      products: row.products_cache,
      ...flags,
    }),
  };
}

/** Phần cấu hình iframe cần để tự style (màu, font, CSS tuỳ chỉnh…). */
function toPublicConfig(cfg: WidgetConfigParsed) {
  return {
    primary_color: cfg.primary_color,
    theme_page_bg: cfg.theme_page_bg,
    theme_page_text: cfg.theme_page_text,
    theme_title_text: cfg.theme_title_text,
    theme_border_color: cfg.theme_border_color,
    theme_button_color: cfg.theme_button_color,
    theme_link_hover_color: cfg.theme_link_hover_color,
    show_price: cfg.show_price,
    show_variants: cfg.show_variants,
    custom_css: cfg.custom_css,
    font_import_url: cfg.font_import_url,
    font_family: resolveWidgetFontFamily(cfg.font_import_url, cfg.font_family),
    theme_cart_count_selector: cfg.theme_cart_count_selector,
    theme_render_mode: cfg.theme_render_mode,
    enable_contact: cfg.enable_contact,
    contact_label: cfg.contact_label,
    contact_url: cfg.contact_url,
    enable_add_to_cart: cfg.enable_add_to_cart,
    enable_quick_view: cfg.enable_quick_view,
  };
}

/** `bi` = chỉ lấy 1 block (mỗi placeholder trên shop là 1 iframe riêng). */
function parseBlockIndex(raw: unknown): number | null {
  const s = raw != null ? String(raw).trim() : '';
  return /^\d+$/.test(s) ? parseInt(s, 10) : null;
}

export async function getPublicBlocks(req: Request, res: Response): Promise<void> {
  const contentType = parseContentType(String(req.query.content_type ?? ''));
  const contentId = String(req.query.content_id ?? '').trim();
  const orgId = String(req.query.org_id ?? '').trim();
  const blogQuery = req.query.blog_id ?? req.query.bid;
  const blogId = blogQuery != null && String(blogQuery).trim() ? String(blogQuery).trim() : undefined;
  if (!contentType || !contentId || !orgId) {
    sendError(res, ApiErrorCode.MissingParams);
    return;
  }
  try {
    logger.debug('serve blocks', { org_id: orgId, content_type: contentType, content_id: contentId });

    let rows = await listBlocksForContent(orgId, contentType, contentId);

    const resolvedBlogId =
      blogId ?? (requiresBlogId(contentType) ? rows.find((r) => r.blog_id)?.blog_id?.trim() : undefined);
    if (isMissingBlogId({ type: contentType, id: contentId, blogId: resolvedBlogId })) {
      sendError(res, ApiErrorCode.BlogIdRequired);
      return;
    }

    const blockIndex = parseBlockIndex(req.query.bi);
    if (blockIndex != null) rows = rows.filter((r) => r.block_index === blockIndex);

    noStore(res);
    if (rows.length === 0) {
      res.json({ has_slider: false, blocks: [], config: {} });
      return;
    }

    const cfg = await getWidgetConfigParsed(orgId);
    const flags = publicFlags(cfg, await productLinkBaseForOrg(orgId));
    res.json({
      has_slider: rows.some((r) => r.display_type === 'slider'),
      blocks: rows.map((r) => toPublicBlock(r, flags)),
      config: toPublicConfig(cfg),
    });
  } catch (err) {
    logger.error('getPublicBlocks failed', { org_id: orgId, content_type: contentType, content_id: contentId, err });
    sendError(res, ApiErrorCode.ServiceUnavailable);
  }
}
