/**
 * Đường dẫn API — dùng chung server (đăng ký route) và client (services).
 *
 * HỢP ĐỒNG BÊN NGOÀI — không đổi nếu chưa hỏi:
 *   - Auth*: App URL / Redirect URI đã đăng ký trên Haravan Partners.
 *   - WidgetBlocks, StorefrontCartAdd: public/widget-frame.html và widget-snippet.js trên các shop đang chạy gọi tới.
 * Path OAuth callback nằm ở server/haravan/auth/callbackBody.ts (chỉ server dùng).
 */
export const ApiRoute = {
  AuthInstall: '/api/auth/install',
  AuthLogin: '/api/auth/login',
  AuthMe: '/api/auth/me',
  AuthLogout: '/api/auth/logout',

  WidgetBlocks: '/api/widget/blocks',
  StorefrontCartAdd: '/api/storefront/cart-add',
  TrackEvents: '/api/t/events',

  AdminDashboard: '/api/admin/dashboard',
  AdminTrackingSummary: '/api/admin/tracking/summary',
  AdminTrackingEvents: '/api/admin/tracking/events',
  AdminTrackingEventLog: '/api/admin/tracking/event-log',
  ApiDocs: '/api/docs',
  ApiDocsSpec: '/api/docs/openapi.json',
  AdminPlan: '/api/admin/plan',
  AdminHistory: '/api/admin/history',
  AdminCleanupOrphanBlocks: '/api/admin/cleanup-orphan-blocks',
  AdminConfig: '/api/admin/config',
  AdminContentCounts: '/api/admin/content-counts',
  AdminContentsByType: '/api/admin/contents/:type',
  AdminContentSuggestions: '/api/admin/contents/:type/:id/suggestions',
  AdminContentBlocks: '/api/admin/contents/:type/:id/blocks',
  AdminContentDetail: '/api/admin/content-detail',
  AdminContentsWithBlocks: '/api/admin/contents-with-blocks',
  AdminContentsWithBlocksHas: '/api/admin/contents-with-blocks/has',
  AdminProducts: '/api/admin/products',
  AdminProductCollections: '/api/admin/product-collections',
  AdminProductSnapshots: '/api/admin/product-snapshots',
  AdminSnippetInstall: '/api/admin/snippet/install',
  AdminThemeStatus: '/api/admin/theme-status',
  AdminSupportMessages: '/api/admin/support/messages',

  TelegramWebhook: '/api/telegram/webhook',
  AdminSupportFeedbackConfirm: '/api/admin/support/feedback/confirm',
  OpsCommands: '/api/ops/v1/commands',

  WebhookSubscribe: '/api/webhook/subscribe',
  WebhookStatus: '/api/webhook/status',
  InternalApiStats: '/api/internal/api-stats',
} as const;

export type ApiRoute = (typeof ApiRoute)[keyof typeof ApiRoute];

/** Điền tham số `:name` trong route (đã encode). Thiếu tham số → lỗi ngay, không gửi request tới path sai. */
export function buildApiPath(route: ApiRoute, params: Record<string, string>): string {
  return route.replace(/:([A-Za-z]+)/g, (_match, name: string) => {
    const value = params[name];
    if (value == null || value === '') throw new Error(`Thiếu tham số route "${name}" cho ${route}`);
    return encodeURIComponent(value);
  });
}
