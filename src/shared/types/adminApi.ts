import type { ContentBlockStatus } from '../constants/contentStatus.js';
import type { PlanId, PlanStatus } from '../constants/plans.js';
import type { PlanLimits } from './plan.js';
import type { SuggestionBasis } from '../constants/suggestions.js';
import type {
  AdminConfiguredContentItem,
  AdminContentListItem,
  ProductSnapshot,
  WidgetBlockRow,
  WidgetConfigParsed,
  WidgetContentType,
} from './widget.js';

/** Hợp đồng request/response của /api/admin/* — dùng chung client (services) và server (route). */

/** GET /api/auth/me — merchant đang đăng nhập. */
export interface AuthMeResponse {
  user_sub?: string;
  email?: string | null;
  login_email?: string | null;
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

export interface AdminContentListQuery {
  q: string;
  status?: ContentBlockStatus;
  page: number;
  pageSize: number;
}

export interface AdminContentRow extends AdminContentListItem {
  block_count: number;
  product_count: number;
  out_of_stock_count: number;
}

export interface AdminContentListResponse {
  items: AdminContentRow[];
  page: number;
  page_size: number;
  has_more: boolean;
  truncated: boolean;
  scanned: number;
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

/** GET /api/admin/contents/:type/:id/blocks */
export interface AdminBlocksResponse {
  blocks: WidgetBlockRow[];
  /** DB không có block nhưng body_html trên Haravan vẫn còn mã widget. */
  haravan_has_widget_markup?: boolean;
}

/** POST /api/admin/product-snapshots */
export interface AdminProductSnapshotsResponse {
  snapshots?: ProductSnapshot[];
}

/** Một block trong body PUT /api/admin/contents/:type/:id/blocks (chỉ field client gửi; products_cache do server tự lấy). */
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

/** PUT /api/admin/contents/:type/:id/blocks?blog_id */
export interface SaveBlocksRequest {
  content_title: string;
  touch_haravan?: boolean;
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

export interface ContentCountsEntry {
  total: number | null;
  configured: number;
}

export type AdminContentCountsResponse = Record<WidgetContentType, ContentCountsEntry>;

export interface SuggestedProduct {
  product: AdminContentListItem;
  score: number;
  matched: string[];
}

export interface AdminContentSuggestionsResponse {
  items: SuggestedProduct[];
  basis: SuggestionBasis;
  /** Chỉ mục sản phẩm của shop đang được dựng: chưa có gợi ý, hỏi lại sau ít giây. */
  preparing: boolean;
}

export interface AdminPlanResponse {
  enforced: boolean;
  plan: PlanId | null;
  status: PlanStatus;
  trial_started_at: string | null;
  expires_at: string | null;
  days_left: number | null;
  trial_ending: boolean;
  can_edit: boolean;
  limits: PlanLimits | null;
}
