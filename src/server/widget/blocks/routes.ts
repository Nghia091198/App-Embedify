import { zValidator } from '@hono/zod-validator';
import type { Context, Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { ApiRoute } from '../../../shared/constants/apiRoutes.js';
import { contentBlocksParamSchema, contentBlocksQuerySchema, saveBlocksBodySchema } from '../../../shared/schemas/blocks.js';
import type { ContentRef } from '../../../shared/types/widget.js';
import { resolveAppOriginFrom } from '../../config/appOrigin.js';
import type { AppEnv } from '../../hono/env.js';
import { jsonError } from '../../hono/errors.js';
import { getShopSession, requireSession } from '../../hono/middleware/session.js';
import { validationHook } from '../../hono/validation.js';
import { loadContentBlocks } from './loadContentBlocks.js';
import { saveContentBlocks } from './saveContentBlocks.js';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';

const SAVE_BODY_LIMIT_BYTES = 4 * 1024 * 1024;

function requestOrigin(c: Context<AppEnv>) {
  return resolveAppOriginFrom({
    host: c.req.header('host'),
    forwardedHost: c.req.header('x-forwarded-host'),
    forwardedProto: c.req.header('x-forwarded-proto'),
    protocol: new URL(c.req.url).protocol === 'https:' ? 'https' : 'http',
  });
}

export function registerAdminBlockRoutes(app: Hono<AppEnv>): void {
  app.use(ApiRoute.AdminContentBlocks, requireSession());

  app.get(
    ApiRoute.AdminContentBlocks,
    zValidator('param', contentBlocksParamSchema, validationHook),
    zValidator('query', contentBlocksQuerySchema, validationHook),
    async function getAdminBlocks(c) {
      const shop = getShopSession(c);
      if (!shop) return jsonError(c, ApiErrorCode.NoOrg);
      const { type, id } = c.req.valid('param');
      const content: ContentRef = { type, id, blogId: c.req.valid('query').blog_id };
      const result = await loadContentBlocks({ shop, content });
      if (result.kind === 'rejected') return jsonError(c, result.code);
      c.header('Cache-Control', 'no-store');
      return c.json(result.body);
    },
  );

  app.put(
    ApiRoute.AdminContentBlocks,
    bodyLimit({ maxSize: SAVE_BODY_LIMIT_BYTES }),
    zValidator('param', contentBlocksParamSchema, validationHook),
    zValidator('query', contentBlocksQuerySchema, validationHook),
    zValidator('json', saveBlocksBodySchema, validationHook),
    async function putAdminBlocks(c) {
      const shop = getShopSession(c);
      if (!shop) return jsonError(c, ApiErrorCode.NoOrg);
      const { type, id } = c.req.valid('param');
      const content: ContentRef = { type, id, blogId: c.req.valid('query').blog_id };
      const result = await saveContentBlocks({
        shop,
        content,
        body: c.req.valid('json'),
        appOrigin: requestOrigin(c),
      });
      if (result.kind === 'rejected') return jsonError(c, result.code);
      c.header('Cache-Control', 'no-store');
      return c.json(result.body);
    },
  );
}
