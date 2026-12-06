import { isMissingBlogId, requiresBlogId } from '../../../shared/constants/contentType.js';
import { renderBlockHtml } from '../../../shared/lib/blockRenderer.js';
import { resolveWidgetFontFamily } from '../../../shared/lib/widgetFont.js';
import type { PublicBlocksQuery } from '../../../shared/schemas/publicApi.js';
import type { WidgetBlockRow, WidgetConfigParsed, WidgetPublicRenderFlags } from '../../../shared/types/widget.js';
import { listBlocksForContent } from '../../db/widgetBlocks.js';
import { getWidgetConfigParsed } from '../../db/widgetConfig.js';
import { logger } from '../../lib/logger.js';
import { productLinkBaseForOrg, publicFlags } from '../renderFlags.js';
import { getTrackingConfig } from '../tracking/config.js';

/**
 * Dữ liệu cho endpoint PUBLIC GET /api/widget/blocks (iframe widget-frame.html, snippet trên storefront).
 * Shape response là hợp đồng với các shop đang chạy — chỉ THÊM field, không đổi/xoá.
 * Không phụ thuộc framework: route (routes.ts) lo request/response.
 */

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
    tracking_enabled: getTrackingConfig().enabled,
  };
}

export type PublicBlocksResult =
  | { kind: 'ok'; body: Record<string, unknown> }
  | { kind: 'blog_id_required' };

const EMPTY_BODY = { has_slider: false, blocks: [], config: {} };

export async function loadPublicBlocks(query: PublicBlocksQuery): Promise<PublicBlocksResult> {
  const { content_type: type, content_id: id, org_id: orgId } = query;
  logger.debug('serve blocks', { org_id: orgId, content_type: type, content_id: id });

  let rows = await listBlocksForContent(orgId, type, id);

  const blogId = query.blogId ?? (requiresBlogId(type) ? rows.find((r) => r.blog_id)?.blog_id?.trim() : undefined);
  if (isMissingBlogId({ type, id, blogId })) return { kind: 'blog_id_required' };

  if (query.blockIndex != null) rows = rows.filter((r) => r.block_index === query.blockIndex);
  if (rows.length === 0) return { kind: 'ok', body: EMPTY_BODY };

  const cfg = await getWidgetConfigParsed(orgId);
  const flags = publicFlags(cfg, await productLinkBaseForOrg(orgId));
  return {
    kind: 'ok',
    body: {
      has_slider: rows.some((r) => r.display_type === 'slider'),
      blocks: rows.map((r) => toPublicBlock(r, flags)),
      config: toPublicConfig(cfg),
    },
  };
}
