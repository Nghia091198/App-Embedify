import type { Hono } from 'hono';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { ApiRoute } from '../../../shared/constants/apiRoutes.js';
import type { AppEnv } from '../../hono/env.js';
import { jsonError } from '../../hono/errors.js';
import { getShopSession, requireSession } from '../../hono/middleware/session.js';
import { loadDashboard } from './loadDashboard.js';

export function registerAdminDashboardRoutes(app: Hono<AppEnv>): void {
  app.use(ApiRoute.AdminDashboard, requireSession());
  app.get(ApiRoute.AdminDashboard, async function getAdminDashboard(c) {
    const shop = getShopSession(c);
    if (!shop) return jsonError(c, ApiErrorCode.NoOrg);
    const body = await loadDashboard({ orgId: shop.orgId, orgName: shop.session.orgname });
    c.header('Cache-Control', 'no-store');
    return c.json(body);
  });
}
