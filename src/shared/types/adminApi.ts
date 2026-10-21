import type { ProductSnapshot, WidgetBlockRow, WidgetContentType } from './widget.js';

/** Hợp đồng request/response của /api/admin/* — dùng chung client (services) và server (route). */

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
