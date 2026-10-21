import type { WidgetConfigParsed } from '../../../shared/types/widget.js';

/**
 * Override config per-shop — không dùng if/else hardcode trong business logic.
 * Thêm orgId vào đây khi cần customize riêng cho 1 shop cụ thể.
 * Deploy lại để có hiệu lực.
 */
export interface ShopOverride {
  /** Ghi đè bất kỳ field nào trong WidgetConfigParsed */
  config?: Partial<WidgetConfigParsed>;
  /** true → bỏ qua check billing, luôn được dùng full feature dù chưa trả tiền */
  bypass_billing?: boolean;
  /** Ghi chú nội bộ — tại sao shop này cần override */
  _note?: string;
}

export const SHOP_OVERRIDES: Record<string, ShopOverride> = {
  /** Shop nội bộ — bypass billing mãi mãi */
  '200000883969': {
    bypass_billing: true,
    _note: 'Internal shop - bypass billing forever',
  },
};

/** Trả về override cho shop, hoặc {} nếu không có */
export function getShopOverride(orgId: string): ShopOverride {
  return SHOP_OVERRIDES[orgId] ?? {};
}

/**
 * Shop được miễn billing (override), bất kể BILLING_ENABLED.
 * CHƯA được nối vào luồng nào — sẽ dùng trong module entitlements khi bật billing.
 * Hiện chỉ `config` trong SHOP_OVERRIDES có hiệu lực (gộp vào widget config ở db/widgetConfig.ts).
 */
export function shopBypassesBilling(orgId: string): boolean {
  return getShopOverride(orgId).bypass_billing === true;
}
