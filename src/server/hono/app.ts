import type { Hono } from 'hono';
import { ApiRoute } from '../../shared/constants/apiRoutes.js';
import { registerPublicApiRoutes } from '../widget/publicApi/routes.js';
import { createHonoApp } from './createApp.js';
import type { AppEnv } from './env.js';

/** App Hono gồm mọi nhóm route ĐÃ chuyển khỏi Express. Thêm nhóm mới: đăng ký ở đây + thêm path vào HONO_ROUTES. */
export function buildHonoApp(): Hono<AppEnv> {
  const app = createHonoApp();
  registerPublicApiRoutes(app);
  return app;
}

/** TẠM THỜI — path Express chuyển tiếp sang Hono qua honoBridge (gỡ cùng Express). */
export const HONO_ROUTES: readonly string[] = [ApiRoute.WidgetBlocks, ApiRoute.StorefrontCartAdd];
