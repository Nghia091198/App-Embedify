import { zValidator } from '@hono/zod-validator';
import type { Hono } from 'hono';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { ApiRoute } from '../../../shared/constants/apiRoutes.js';
import { adminContentsParamSchema, adminContentsQuerySchema } from '../../../shared/schemas/adminContents.js';
import type { AppEnv } from '../../hono/env.js';
import { jsonError } from '../../hono/errors.js';
import { getShopSession, requireSession } from '../../hono/middleware/session.js';
import { validationHook } from '../../hono/validation.js';
import { logger } from '../../lib/logger.js';
import { DatabaseUnavailableError, loadAdminContentList } from './loadAdminContentList.js';
import { warmProductIndex } from '../suggestions/loadSuggestions.js';
import { loadContentCounts } from './loadContentCounts.js';

export function registerAdminContentRoutes(app: Hono<AppEnv>): void {
  app.use(ApiRoute.AdminContentsByType, requireSession());
  app.get(
    ApiRoute.AdminContentsByType,
    zValidator('param', adminContentsParamSchema, validationHook),
    zValidator('query', adminContentsQuerySchema, validationHook),
    async function listAdminContents(c) {
      const shop = getShopSession(c);
      if (!shop) return jsonError(c, ApiErrorCode.NoOrg);
      const { type } = c.req.valid('param');
      const { q, status, page, page_size: pageSize } = c.req.valid('query');
      try {
        const body = await loadAdminContentList({ orgId: shop.orgId, token: shop.token, type, q, status, page, pageSize });
        if (body.truncated) {
          logger('listAdminContents', ApiRoute.AdminContentsByType, undefined, {
            org_id: shop.orgId,
            content_type: type,
            status: status ?? 'all',
            scanned: body.scanned,
            truncated: true,
          });
        }
        c.header('Cache-Control', 'no-store');
        return c.json(body);
      } catch (err) {
        if (!(err instanceof DatabaseUnavailableError)) throw err;
        logger('listAdminContents', ApiRoute.AdminContentsByType, err, { org_id: shop.orgId, content_type: type });
        return jsonError(c, ApiErrorCode.ServiceUnavailable);
      }
    },
  );

  app.use(ApiRoute.AdminContentCounts, requireSession());
  app.get(ApiRoute.AdminContentCounts, async function getAdminContentCounts(c) {
    const shop = getShopSession(c);
    if (!shop) return jsonError(c, ApiErrorCode.NoOrg);
    warmProductIndex(shop);
    try {
      const body = await loadContentCounts({ orgId: shop.orgId, token: shop.token });
      c.header('Cache-Control', 'no-store');
      return c.json(body);
    } catch (err) {
      if (!(err instanceof DatabaseUnavailableError)) throw err;
      logger('getAdminContentCounts', ApiRoute.AdminContentCounts, err, { org_id: shop.orgId });
      return jsonError(c, ApiErrorCode.ServiceUnavailable);
    }
  });
}
