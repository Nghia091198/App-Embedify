/** Khai báo theme tự đặt trong layout (`<script type="application/json" id="embedify-theme">`). */
export interface ThemeDeclaration {
  /** Họ theme, vd. `fox`. */
  family: string;
  /** Phiên bản theme — đổi khi thẻ sản phẩm đổi giao diện. */
  version: string;
  /** Phiên bản hợp đồng với Embedify. */
  contract: number;
  /** Tên template phụ render thẻ sản phẩm hàng loạt: `/search?...&view=<cardView>`. */
  cardView: string;
  /** Số sản phẩm tối đa mỗi request. */
  batchLimit: number;
  /** Đường dẫn object giỏ hàng trên `window` (vd. `FOX.cartAction`), có `addToCart({ variantId, quantity })`. */
  cartApi: string | null;
}

/** GET /api/admin/theme-status */
export interface ThemeStatusResponse {
  /** Khai báo đọc được từ trang chủ storefront; null = theme không thuộc hệ sinh thái. */
  declaration: ThemeDeclaration | null;
  /** Hợp đồng theme khai báo có được app hỗ trợ không. */
  supported: boolean;
  /** Không đọc được storefront (mạng, shop khoá mật khẩu…). */
  error?: string;
}
