import { zValidator } from '@hono/zod-validator';
import type { Hono } from 'hono';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { ApiRoute } from '../../../shared/constants/apiRoutes.js';
import { contentBlocksParamSchema, contentBlocksQuerySchema } from '../../../shared/schemas/blocks.js';
import type { ContentRef } from '../../../shared/types/widget.js';
import { ProductCatalogError } from '../../haravan/services/products.js';
import type { AppEnv } from '../../hono/env.js';
import { jsonError } from '../../hono/errors.js';
import { getShopSession, requireSession } from '../../hono/middleware/session.js';
import { validationHook } from '../../hono/validation.js';
import { logger } from '../../lib/logger.js';
import { connectProductIndexToWebhooks } from './connectProductEvents.js';
import { loadSuggestions } from './loadSuggestions.js';

export function registerAdminSuggestionRoutes(app: Hono<AppEnv>): void {
  connectProductIndexToWebhooks();
  app.use(ApiRoute.AdminContentSuggestions, requireSession());
  app.get(
    ApiRoute.AdminContentSuggestions,
    zValidator('param', contentBlocksParamSchema, validationHook),
    zValidator('query', contentBlocksQuerySchema, validationHook),
    async function getContentSuggestions(c) {
      const shop = getShopSession(c);
      if (!shop) return jsonError(c, ApiErrorCode.NoOrg);
      const { type, id } = c.req.valid('param');
      const content: ContentRef = { type, id, blogId: c.req.valid('query').blog_id };
      try {
        const result = await loadSuggestions({ shop, content });
        if (result.kind === 'rejected') return jsonError(c, result.code);
        c.header('Cache-Control', 'no-store');
        return c.json(result.body);
      } catch (err) {
        if (!(err instanceof ProductCatalogError)) throw err;
        logger('getContentSuggestions', ApiRoute.AdminContentSuggestions, err, { org_id: shop.orgId });
        return jsonError(c, ApiErrorCode.ServiceUnavailable);
      }
    },
  );
}
