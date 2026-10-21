/** Global constants — áp dụng cho mọi shop, không lưu trong DB */
export const WIDGET_DEFAULTS = {
  APP_NAME: 'Embedify',
  APP_VERSION: '1.0.0',
  APP_BUILD_DATE: '2026-05-15',
  APP_SUPPORT_EMAIL: 'anhnghia0998@gmail.com',
  APP_SUPPORT_URL: 'https://zalo.me/0344107190',

  /** Số block tối đa mỗi nội dung */
  MAX_BLOCKS_PER_CONTENT: 3,
  /** Số sản phẩm tối đa mỗi block */
  MAX_PRODUCTS_PER_BLOCK: 12,
  /** Hiển thị sản phẩm ẩn trong danh sách chọn */
  SHOW_HIDDEN_PRODUCTS: false,

  /**
   * BILLING_ENABLED — kiểm soát toàn bộ hệ thống billing.
   *
   * false (mặc định): chưa bật giá trên Haravan Partners
   *   → tất cả shop dùng free, hook app_subscriptions/update không xử lý
   *   → không check plan khi dùng app
   *
   * true: đã bật giá trên Haravan Partners
   *   → hook app_subscriptions/update xử lý đầy đủ (upsert paid_at, expires_at, status)
   *   → check plan khi cần (implement sau)
   *
   * Khi muốn bật billing: đổi thành true + deploy lại.
   */
  BILLING_ENABLED: false,
} as const;

/** Khớp BlockConfigAccordion — grid desktop 2–5, mobile 1–2 */
export const GRID_DESKTOP_COLS = [2, 3, 4, 5] as const;
export const GRID_MOBILE_COLS = [1, 2] as const;

export type AboutLimitRow = { label: string; value: string };

/** Giới hạn hiển thị tab Giới thiệu (đồng bộ WIDGET_DEFAULTS). */
export function getAboutLimits(): AboutLimitRow[] {
  const d = WIDGET_DEFAULTS;
  return [
    { label: 'Block / nội dung', value: String(d.MAX_BLOCKS_PER_CONTENT) },
    { label: 'Sản phẩm / block', value: String(d.MAX_PRODUCTS_PER_BLOCK) },
    {
      label: 'Grid desktop',
      value: `${GRID_DESKTOP_COLS[0]}–${GRID_DESKTOP_COLS[GRID_DESKTOP_COLS.length - 1]} cột`,
    },
    {
      label: 'Grid mobile',
      value: `${GRID_MOBILE_COLS[0]}–${GRID_MOBILE_COLS[GRID_MOBILE_COLS.length - 1]} cột`,
    },
    {
      label: 'Sản phẩm ẩn (admin)',
      value: d.SHOW_HIDDEN_PRODUCTS ? 'Hiển thị' : 'Không hiển thị',
    },
  ];
}

/** Bullet tính năng tab Giới thiệu — text lấy từ WIDGET_DEFAULTS + grid constants. */
export function getAboutFeatures(): Array<[icon: string, text: string]> {
  const d = WIDGET_DEFAULTS;
  const gridDesk =
    GRID_DESKTOP_COLS.length > 1
      ? `${GRID_DESKTOP_COLS[0]}–${GRID_DESKTOP_COLS[GRID_DESKTOP_COLS.length - 1]}`
      : String(GRID_DESKTOP_COLS[0]);
  const gridMob =
    GRID_MOBILE_COLS.length > 1
      ? `${GRID_MOBILE_COLS[0]}–${GRID_MOBILE_COLS[GRID_MOBILE_COLS.length - 1]}`
      : String(GRID_MOBILE_COLS[0]);

  return [
    [
      'widgets',
      `Tạo tối đa ${d.MAX_BLOCKS_PER_CONTENT} block sản phẩm trong một nội dung, mỗi block tối đa ${d.MAX_PRODUCTS_PER_BLOCK} sản phẩm`,
    ],
    [
      'grid_view',
      `Hiển thị dạng Grid (${gridDesk} cột desktop, ${gridMob} cột mobile) hoặc Slider tự động — responsive`,
    ],
    ['search', 'Chọn vị trí chèn linh hoạt: đầu bài, sau đoạn văn bất kỳ, hoặc cuối bài'],
    [
      'shopping_cart',
      'Nút Mua hàng tích hợp giỏ Haravan, Xem nhanh (Quickview), swatch phân loại và gallery ảnh',
    ],
    ['palette', 'Tùy chỉnh màu chủ đạo, font chữ và CSS riêng đồng bộ storefront'],
    [
      'sync',
      d.SHOW_HIDDEN_PRODUCTS
        ? 'Cấu hình áp dụng ngay trên storefront; có thể chọn cả sản phẩm ẩn trong admin'
        : 'Cấu hình áp dụng ngay trên storefront — không cần lưu lại từng bài',
    ],
  ];
}
