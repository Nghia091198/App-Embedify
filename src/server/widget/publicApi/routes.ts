import { zValidator } from '@hono/zod-validator';
import type { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { getCookie } from 'hono/cookie';
import { cors } from 'hono/cors';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { ApiRoute } from '../../../shared/constants/apiRoutes.js';
import { cartAddBodySchema, cartAddQuerySchema, publicBlocksQuerySchema } from '../../../shared/schemas/publicApi.js';
import { addToStorefrontCart } from '../../api/storefrontProxy.js';
import { SESSION_COOKIE } from '../../haravan/auth/config.js';
import type { AppEnv } from '../../hono/env.js';
import { jsonError } from '../../hono/errors.js';
import { validationHookWith } from '../../hono/validation.js';
import { logger } from '../../lib/logger.js';
import { loadPublicBlocks } from './handlers.js';

const CART_ADD_BODY_LIMIT_BYTES = 64 * 1024;
const PREFLIGHT_MAX_AGE_SECONDS = 86_400;

/**
 * Route PUBLIC — iframe / snippet trên storefront gọi, không có session admin.
 * Path, tham số và mã lỗi là hợp đồng với các shop đang chạy (giữ missing_params, missing_variant_id…).
 */
export function registerPublicApiRoutes(app: Hono<AppEnv>): void {
  app.use(ApiRoute.WidgetBlocks, cors({ origin: '*', allowMethods: ['GET', 'OPTIONS'] }));
  app.get(
    ApiRoute.WidgetBlocks,
    zValidator('query', publicBlocksQuerySchema, validationHookWith(ApiErrorCode.MissingParams)),
    async function getPublicBlocks(c) {
      const query = c.req.valid('query');
      try {
        const result = await loadPublicBlocks(query);
        if (result.kind === 'blog_id_required') return jsonError(c, ApiErrorCode.BlogIdRequired);
        c.header('Cache-Control', 'no-store');
        return c.json(result.body);
      } catch (err) {
        logger('getPublicBlocks', ApiRoute.WidgetBlocks, err, {
          org_id: query.org_id,
          content_type: query.content_type,
          content_id: query.content_id,
        });
        return jsonError(c, ApiErrorCode.ServiceUnavailable);
      }
    },
  );

  app.use(
    ApiRoute.StorefrontCartAdd,
    cors({ origin: '*', allowMethods: ['POST', 'OPTIONS'], allowHeaders: ['Content-Type'], maxAge: PREFLIGHT_MAX_AGE_SECONDS }),
  );
  app.post(
    ApiRoute.StorefrontCartAdd,
    bodyLimit({ maxSize: CART_ADD_BODY_LIMIT_BYTES }),
    zValidator('json', cartAddBodySchema, validationHookWith(ApiErrorCode.MissingVariantId)),
    zValidator('query', cartAddQuerySchema, validationHookWith(ApiErrorCode.BadParams)),
    async function storefrontCartAdd(c) {
      const { variantId, quantity } = c.req.valid('json');
      const result = await addToStorefrontCart({
        variantId,
        quantity,
        sessionId: getCookie(c, SESSION_COOKIE),
        orgId: c.req.valid('query').org_id,
      });
      switch (result.kind) {
        case 'ok':
          return c.json({ ok: true, item: result.item, shop_domain: result.shopDomain });
        case 'unauthorized':
          return jsonError(c, ApiErrorCode.Unauthorized);
        case 'shop_domain_not_found':
          return jsonError(c, ApiErrorCode.ShopDomainNotFound);
        case 'proxy_failed':
          return jsonError(c, ApiErrorCode.ProxyFailed, { message: result.message });
        case 'store_error':
          return c.json(
            { error: 'store_error', status: result.status, detail: result.detail },
            result.status as ContentfulStatusCode,
          );
        default: {
          const unhandled: never = result;
          return unhandled;
        }
      }
    },
  );
}
