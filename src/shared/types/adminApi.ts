import type {
  AdminConfiguredContentItem,
  ProductSnapshot,
  WidgetBlockHistoryItem,
  WidgetBlockRow,
  WidgetConfigParsed,
  WidgetContentType,
} from './widget.js';

/** Hợp đồng request/response của /api/admin/* — dùng chung client (services) và server (route). */

/** GET /api/auth/me — merchant đang đăng nhập. */
export interface AuthMeResponse {
  user_sub?: string;
  email?: string | null;
  name?: string | null;
  orgid?: string | null;
  orgname?: string | null;
  shop_domain?: string | null;
  shop_email?: string | null;
  operator_email?: string | null;
}

/** GET /api/admin/config */
export interface AdminConfigResponse {
  config?: WidgetConfigParsed;
  /** Loại nội dung nào đã có ít nhất 1 block (để hiện chấm báo trên tab). */
  configured_blocks?: Partial<Record<WidgetContentType, boolean>>;
}

/** GET /api/admin/block-history?limit&offset */
export interface AdminBlockHistoryPage {
  items?: WidgetBlockHistoryItem[];
  total?: number;
  limit?: number;
  offset?: number;
  /** Email người vận hành shop (hiển thị "ai đã sửa"). `shop_email` là tên cũ, cùng giá trị. */
  operator_email?: string | null;
  shop_email?: string | null;
}

/** GET /api/admin/contents-with-blocks — nội dung đã có block trong app. */
export interface AdminConfiguredContentsPage {
  items?: AdminConfiguredContentItem[];
  page?: number;
  page_size?: number;
  has_more?: boolean;
  total?: number;
}

/** GET /api/admin/content-detail */
export interface AdminContentDetail {
  id?: string;
  title: string;
  handle?: string;
  body_html: string;
  blog_id?: string;
  blog_handle?: string;
}

/** GET /api/admin/blocks/:type/:id */
export interface AdminBlocksResponse {
  blocks: WidgetBlockRow[];
  /** DB không có block nhưng body_html trên Haravan vẫn còn mã widget. */
  haravan_has_widget_markup?: boolean;
}

/** POST /api/admin/product-snapshots */
export interface AdminProductSnapshotsResponse {
  snapshots?: ProductSnapshot[];
}

/** Một block trong body POST /api/admin/blocks (chỉ field client gửi; products_cache do server tự lấy). */
export interface SaveBlockInput {
  block_index: number;
  title: string | null;
  position: string;
  display_type: WidgetBlockRow['display_type'];
  grid_desktop_cols: number;
  grid_mobile_cols: number;
  grid_gap_px: number;
  slider_desktop_count: number;
  slider_mobile_count: number;
  product_ids: string[];
}

/** POST /api/admin/blocks */
export interface SaveBlocksRequest {
  content_type: WidgetContentType;
  content_id: string;
  content_title: string;
  content_thumbnail?: string;
  blog_id?: string;
  blocks: SaveBlockInput[];
}

export interface SaveBlocksResponse {
  blocks?: WidgetBlockRow[];
  haravan_touched?: boolean;
  haravan_touch_error?: string;
  history_events?: number;
  history_error?: string;
  haravan_embed?: {
    iframe_in_body: boolean;
    app_origin_source: 'env' | 'request' | 'none';
    app_origin_used: string;
  };
}
