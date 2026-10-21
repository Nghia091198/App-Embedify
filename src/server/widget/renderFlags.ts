import type { WidgetConfigParsed, WidgetPublicRenderFlags } from '../../shared/types/widget.js';
import { getHaravanSessionByOrgId } from '../db/sessionStore.js';

/** Cờ hiển thị widget lấy từ cấu hình shop — dùng khi render block (storefront) và khi ghi HTML tĩnh vào body. */
export function publicFlags(cfg: WidgetConfigParsed, productLinkBase: string | null): WidgetPublicRenderFlags {
  return {
    enable_add_to_cart: cfg.enable_add_to_cart,
    enable_quick_view: cfg.enable_quick_view,
    show_price: cfg.show_price,
    show_variants: cfg.show_variants,
    show_quantity: cfg.show_quantity,
    show_product_thumbs: cfg.show_product_thumbs,
    product_thumb_count: cfg.product_thumb_count,
    enable_contact: cfg.enable_contact,
    contact_label: cfg.contact_label,
    contact_url: cfg.contact_url,
    ...(productLinkBase ? { product_link_base: productLinkBase } : {}),
  };
}

/**
 * `https://{shop_domain}` từ `shop_info` lưu lúc OAuth. Iframe widget-frame chạy trên domain của app,
 * nên link `/products/...` phải ghép domain storefront mới mở đúng shop.
 */
export async function productLinkBaseForOrg(orgId: string): Promise<string | null> {
  const row = await getHaravanSessionByOrgId(orgId);
  const info = row?.shop_info;
  if (!info || typeof info !== 'object') return null;
  const raw = (info as { shop_domain?: unknown }).shop_domain;
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const host = raw.trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
  return host ? `https://${host}` : null;
}
