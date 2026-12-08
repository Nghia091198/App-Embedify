import type { Hono } from 'hono';
import { ApiRoute } from '../../shared/constants/apiRoutes.js';
import { registerApiDocsRoutes } from '../docs/routes.js';
import { registerOpsHubRoutes } from '../opsHub/routes.js';
import { registerSupportRoutes } from '../support/routes.js';
import { registerAdminBlockRoutes } from '../widget/blocks/routes.js';
import { registerAdminContentRoutes } from '../widget/contents/routes.js';
import { registerAdminDashboardRoutes } from '../widget/dashboard/routes.js';
import { registerAdminHistoryRoutes } from '../widget/history/routes.js';
import { registerAdminPlanRoutes } from '../widget/plan/routes.js';
import { registerAdminSuggestionRoutes } from '../widget/suggestions/routes.js';
import { registerPublicApiRoutes } from '../widget/publicApi/routes.js';
import { registerAdminTrackingReportRoutes } from '../widget/tracking/reportRoutes.js';
import { registerTrackingRoutes } from '../widget/tracking/routes.js';
import { createHonoApp } from './createApp.js';
import type { AppEnv } from './env.js';

/** App Hono gồm mọi nhóm route ĐÃ chuyển khỏi Express. Thêm nhóm mới: đăng ký ở đây + thêm path vào HONO_ROUTES. */
export function buildHonoApp(): Hono<AppEnv> {
  const app = createHonoApp();
  registerPublicApiRoutes(app);
  registerTrackingRoutes(app);
  registerAdminContentRoutes(app);
  registerAdminBlockRoutes(app);
  registerAdminHistoryRoutes(app);
  registerAdminDashboardRoutes(app);
  registerAdminTrackingReportRoutes(app);
  registerAdminPlanRoutes(app);
  registerAdminSuggestionRoutes(app);
  registerSupportRoutes(app);
  registerOpsHubRoutes(app);
  registerApiDocsRoutes(app);
  return app;
}

/** TẠM THỜI — path Express chuyển tiếp sang Hono qua honoBridge (gỡ cùng Express). */
export const HONO_ROUTES: readonly string[] = [
  ApiRoute.WidgetBlocks,
  ApiRoute.StorefrontCartAdd,
  ApiRoute.TrackEvents,
  ApiRoute.AdminContentCounts,
  ApiRoute.AdminContentsByType,
  ApiRoute.AdminContentBlocks,
  ApiRoute.AdminContentSuggestions,
  ApiRoute.AdminHistory,
  ApiRoute.AdminDashboard,
  ApiRoute.AdminTrackingSummary,
  ApiRoute.AdminTrackingEvents,
  ApiRoute.AdminTrackingEventLog,
  ApiRoute.ApiDocs,
  ApiRoute.ApiDocsSpec,
  ApiRoute.AdminPlan,
  ApiRoute.AdminSupportMessages,
  ApiRoute.TelegramWebhook,
  ApiRoute.AdminSupportFeedbackConfirm,
  ApiRoute.OpsCommands,
];
