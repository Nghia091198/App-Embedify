import type { WidgetConfigParsed } from '../../../shared/types/widget.js';

/**
 * Ghi đè cấu hình widget cho từng shop (orgId), gộp sau cấu hình gốc ở db/widgetConfig.ts.
 * Miễn billing KHÔNG đặt ở đây — xem server/billing/billingWhitelist.ts.
 * Deploy lại để có hiệu lực.
 */
export interface ShopOverride {
  config?: Partial<WidgetConfigParsed>;
  /** Lý do ghi đè (nội bộ). */
  note?: string;
}

const SHOP_OVERRIDES: Record<string, ShopOverride> = {};

export function getShopOverride(orgId: string): ShopOverride {
  return SHOP_OVERRIDES[orgId] ?? {};
}
