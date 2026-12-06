import { zValidator } from '@hono/zod-validator';
import type { Hono } from 'hono';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { ApiRoute } from '../../../shared/constants/apiRoutes.js';
import { adminHistoryQuerySchema } from '../../../shared/schemas/history.js';
import type { AppEnv } from '../../hono/env.js';
import { jsonError } from '../../hono/errors.js';
import { getShopSession, requireSession } from '../../hono/middleware/session.js';
import { validationHook } from '../../hono/validation.js';
import { loadHistory } from './loadHistory.js';

export function registerAdminHistoryRoutes(app: Hono<AppEnv>): void {
  app.use(ApiRoute.AdminHistory, requireSession());
  app.get(
    ApiRoute.AdminHistory,
    zValidator('query', adminHistoryQuerySchema, validationHook),
    async function listAdminHistory(c) {
      const shop = getShopSession(c);
      if (!shop) return jsonError(c, ApiErrorCode.NoOrg);
      const body = await loadHistory({
        orgId: shop.orgId,
        orgName: shop.session.orgname,
        query: c.req.valid('query'),
      });
      c.header('Cache-Control', 'no-store');
      return c.json(body);
    },
  );
}
