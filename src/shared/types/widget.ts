import type { BlockSettingField } from '../constants/history.js';
import type { ContentType } from '../constants/contentType.js';
import type { ThemeRenderMode } from '../constants/themeContract.js';

/** Alias giữ tương thích — dùng `ContentType` (shared/constants/contentType) cho code mới. */
export type WidgetContentType = ContentType;

/** Tham chiếu tới MỘT nội dung trên Haravan — dùng làm input thay cho bộ (type, id, blogId) rời rạc. */
export interface ContentRef {
  type: ContentType;
  id: string;
  /** Bắt buộc khi type = article (bài viết nằm trong blog). */
  blogId?: string;
}

export type BlockPosition = 'start' | `after_p_${number}` | 'end';

export type BlockDisplayType = 'grid' | 'slider';

export interface ProductImage {
  id: string | null;
  src: string;
  alt: string | null;
  position: number | null;
  width: number | null;
  height: number | null;
  variant_ids: string[];
}

export interface ProductVariant {
  id: string;
  product_id: string | null;
  title: string;
  option1: string | null;
  option2: string | null;
  option3: string | null;
  sku: string | null;
  barcode: string | null;
  /** Giá thô (số), KHÔNG nhân 100 như Shopify. Haravan dùng VND nguyên đơn vị. */
  price: number | null;
  compare_at_price: number | null;
  /** "1.500.000 ₫" — định dạng sẵn để render không cần Intl ở client */
  formatted_price: string | null;
  formatted_compare_at_price: string | null;
  available: boolean;
  inventory_quantity: number | null;
  inventory_management: string | null;
  inventory_policy: string | null;
  requires_shipping: boolean;
  taxable: boolean;
  weight: number | null;
  weight_unit: string | null;
  grams: number | null;
  position: number | null;
  featured_image: ProductImage | null;
}

/**
 * Mirror Haravan storefront `product.js` (snake_case) + `formatted_price` để render thẳng.
 * Field naming/semantics khớp `/products/{handle}.js` của Haravan.
 */
export interface ProductSnapshot {
  id: string;
  title: string;
  handle: string;
  /** Path storefront (vd. `/products/<handle>` hoặc path từ API); preview ghép `shop_domain` + `/` + link bỏ slash đầu. */
  url: string;
  /** body_html đã strip HTML */
  description: string;
  body_html: string | null;
  vendor: string | null;
  /** product_type ở admin API */
  type: string | null;
  tags: string[];
  /** Tên các option, ví dụ ["Size","Color"] — giống product.js storefront */
  options: string[];
  price: number | null;
  price_min: number | null;
  price_max: number | null;
  price_varies: boolean;
  compare_at_price: number | null;
  compare_at_price_min: number | null;
  compare_at_price_max: number | null;
  compare_at_price_varies: boolean;
  formatted_price: string | null;
  formatted_compare_at_price: string | null;
  available: boolean;
  published: boolean;
  published_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  /** URL ảnh đại diện (storefront-style) */
  featured_image: string | null;
  images: ProductImage[];
  variants: ProductVariant[];
  /** Tiện lợi: sku của variant đầu tiên */
  sku: string | null;
}

export interface WidgetBlockRow {
  id: string;
  org_id: string;
  content_type: WidgetContentType;
  content_id: string;
  /** Haravan blog id khi content_type = article */
  blog_id?: string | null;
  block_index: number;
  title: string | null;
  position: string;
  display_type: BlockDisplayType;
  grid_desktop_cols: 2 | 3 | 4 | 5;
  grid_mobile_cols: 1 | 2;
  /** Khoảng cách giữa các ô sản phẩm (grid + slider), px — clamp 8–48 khi lưu. */
  grid_gap_px: number;
  slider_desktop_count: number;
  slider_mobile_count: number;
  product_ids: string[];
  products_cache: ProductSnapshot[];
  created_at: string;
  updated_at: string;
}

export interface WidgetBlockInput {
  id?: string;
  block_index: number;
  title: string | null;
  position: string;
  display_type: BlockDisplayType;
  grid_desktop_cols: 2 | 3 | 4 | 5;
  grid_mobile_cols: 1 | 2;
  grid_gap_px: number;
  slider_desktop_count: number;
  slider_mobile_count: number;
  product_ids: string[];
}

export type WidgetConfigKey =
  | 'show_hidden_products'
  | 'max_blocks_per_content'
  | 'max_products_per_block'
  | 'enable_add_to_cart'
  | 'enable_quick_view'
  | 'primary_color'
  | 'theme_page_bg'
  | 'theme_page_text'
  | 'theme_title_text'
  | 'theme_border_color'
  | 'theme_button_color'
  | 'theme_link_hover_color'
  | 'show_price'
  | 'show_variants'
  | 'show_quantity'
  | 'show_product_thumbs'
  | 'product_thumb_count'
  | 'enable_contact'
  | 'contact_label'
  | 'contact_url'
  | 'custom_css'
  | 'font_import_url'
  | 'font_family'
  | 'theme_cart_count_selector'
  | 'theme_render_mode';

export interface WidgetConfigParsed {
  show_hidden_products: boolean;
  max_blocks_per_content: number;
  max_products_per_block: number;
  enable_add_to_cart: boolean;
  enable_quick_view: boolean;
  primary_color: string;
  /** Rỗng = dùng mặc định giao diện widget */
  theme_page_bg: string;
  theme_page_text: string;
  theme_title_text: string;
  theme_border_color: string;
  /** Rỗng = dùng màu chủ đạo */
  theme_button_color: string;
  theme_link_hover_color: string;
  show_price: boolean;
  /** Swatch phân loại trên card (ảnh variant / nhãn option). */
  show_variants: boolean;
  /** Bộ +/- số lượng trên card; tắt thì luôn thêm giỏ với qty = 1. */
  show_quantity: boolean;
  /** Gallery ảnh phụ `.wg-product-thumbs` dưới ảnh chính. */
  show_product_thumbs: boolean;
  /** Số thumb tối đa (1–8), chỉ khi `show_product_thumbs`. */
  product_thumb_count: number;
  enable_contact: boolean;
  contact_label: string;
  contact_url: string;
  custom_css: string;
  font_import_url: string;
  font_family: string;
  /**
   * CSS selector badge giỏ trên theme storefront (vd. `.header-cart-count`).
   * Rỗng = snippet không đoán selector mặc định.
   */
  theme_cart_count_selector: string;
  /** `theme` chỉ có tác dụng khi storefront có khai báo theme hợp lệ; ngược lại snippet vẫn dùng iframe. */
  theme_render_mode: ThemeRenderMode;
}

/** Cờ render block (admin preview + HTML tĩnh Haravan; iframe lấy config live từ API). */
export interface WidgetPublicRenderFlags {
  enable_add_to_cart: boolean;
  enable_quick_view: boolean;
  show_price: boolean;
  /** Swatch phân loại trên card (ảnh variant / nhãn option). */
  show_variants: boolean;
  show_quantity: boolean;
  show_product_thumbs: boolean;
  product_thumb_count: number;
  enable_contact: boolean;
  contact_label: string;
  contact_url: string;
  /**
   * Chỉ dùng admin preview: `https://shop-domain` (không slash cuối).
   * Khi có — link sản phẩm trong block dùng URL tuyệt đối tới storefront; khi không — `/products/...` (đúng khi HTML nằm trên shop).
   */
  product_link_base?: string | null;
}

export interface AdminContentListItem {
  /** Số block đang có (chỉ GET /api/admin/contents); thiếu = không đếm được. */
  block_count?: number;
  id: string;
  title: string;
  handle: string;
  /** Chỉ article: cần để fetch chi tiết */
  blog_id?: string;
  /** Handle blog (URL) — article */
  blog_handle?: string;
  body_html?: string;
  sku?: string;
  price?: string;
  available?: boolean;
  published?: boolean;
  thumbnail?: string | null;
}

export interface AdminContentsResponse {
  items: AdminContentListItem[];
  page: number;
  page_size: number;
  has_more: boolean;
}

export interface AdminContentsScanPage extends AdminContentsResponse {
  truncated: boolean;
  scanned: number;
}

/** Nội dung đã cấu hình block (kèm số block) — server trả về, client hiển thị ở ConfiguredContentPanel. */
export interface AdminConfiguredContentItem extends AdminContentListItem {
  block_count: number;
}

export interface AdminProductsResponse {
  items: AdminContentListItem[];
  page: number;
  page_size: number;
  has_more: boolean;
}

/** Danh mục tùy chỉnh Haravan (nhóm sản phẩm) — dùng filter picker admin. */
export interface ProductCustomCollectionItem {
  id: string;
  title: string;
  handle: string;
}

export type WidgetBlockHistoryAction = 'added' | 'removed' | 'updated';

export type ProductHistoryChangeType = 'product_added' | 'product_removed' | 'product_moved';

export interface ProductHistoryChange {
  type: ProductHistoryChangeType;
  product_id: string;
  product_title: string;
  from_index?: number;
  to_index?: number;
}

export type BlockSettingValue = string | number | null;

export interface BlockSettingChange {
  type: 'setting_changed';
  field: BlockSettingField;
  from: BlockSettingValue;
  to: BlockSettingValue;
}

export interface HistoryActor {
  key: string;
  name: string | null;
  email: string | null;
}

export interface HistoryItem {
  id: string;
  content_type: WidgetContentType;
  content_id: string;
  content_blog_id: string | null;
  content_title: string;
  action: WidgetBlockHistoryAction;
  block_index: number;
  block_label: string;
  actor: HistoryActor | null;
  product_changes: ProductHistoryChange[];
  setting_changes: BlockSettingChange[];
  created_at: string;
}

export interface AdminHistoryResponse {
  items: HistoryItem[];
  next_cursor: string | null;
  actors?: HistoryActor[];
}

export interface DashboardStats {
  contents_with_blocks: Record<WidgetContentType, number>;
  block_count: number;
  product_count: number;
  out_of_stock_count: number;
}

export interface DashboardAttentionItem {
  content_type: WidgetContentType;
  content_id: string;
  content_blog_id: string | null;
  title: string | null;
  out_of_stock_count: number;
}

export interface AdminDashboardResponse {
  stats: DashboardStats;
  attention: DashboardAttentionItem[];
  recent: HistoryItem[];
  truncated: boolean;
}
