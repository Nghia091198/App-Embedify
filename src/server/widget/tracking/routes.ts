import type { Context, Hono, MiddlewareHandler } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { ApiRoute } from '../../../shared/constants/apiRoutes.js';
import {
  TRACK_BODY_MAX_BYTES,
  TRACK_RATE_LIMIT_REQUESTS,
  TRACK_RATE_LIMIT_WINDOW_MS,
} from '../../../shared/constants/tracking.js';
import { trackEventsBatchSchema } from '../../../shared/schemas/trackEvents.js';
import type { AppEnv } from '../../hono/env.js';
import { jsonError } from '../../hono/errors.js';
import { clientIpOf } from '../../lib/clientIp.js';
import { logger } from '../../lib/logger.js';
import { createRateLimiter, type RateLimiter } from '../../lib/rateLimit.js';
import { getTrackingConfig } from './config.js';
import { ingestTrackEvents } from './ingest.js';

const PREFLIGHT_MAX_AGE_SECONDS = 86_400;
const RATE_LIMIT_MAX_IPS = 10_000;
const ORG_ID_LOG_RE = /^\d{1,20}$/;
const NO_CONTENT_STATUS = 204;

const defaultLimiter = createRateLimiter({
  limit: TRACK_RATE_LIMIT_REQUESTS,
  windowMs: TRACK_RATE_LIMIT_WINDOW_MS,
  maxKeys: RATE_LIMIT_MAX_IPS,
});

async function peekOrgIdForLog(c: Context): Promise<string | undefined> {
  const length = Number(c.req.header('content-length'));
  if (!Number.isFinite(length) || length <= 0 || length > TRACK_BODY_MAX_BYTES) return undefined;
  try {
    const parsed = JSON.parse(await c.req.text()) as { events?: unknown };
    const first = Array.isArray(parsed?.events) ? (parsed.events[0] as { org_id?: unknown } | undefined) : undefined;
    const orgId = first?.org_id;
    return typeof orgId === 'string' && ORG_ID_LOG_RE.test(orgId) ? orgId : undefined;
  } catch {
    return undefined;
  }
}

const trackingGate: MiddlewareHandler<AppEnv> = async function trackingGate(c, next) {
  c.header('Cache-Control', 'no-store');
  if (!getTrackingConfig().enabled) return c.body(null, NO_CONTENT_STATUS);
  await next();
};

function trackingRateLimit(limiter: RateLimiter): MiddlewareHandler<AppEnv> {
  return async function trackingRateLimit(c, next) {
    const result = limiter.hit(clientIpOf(c));
    if (result.allowed) {
      await next();
      return;
    }
    logger.warn('track events rate limited', {
      org_id: await peekOrgIdForLog(c),
      retry_after_s: result.retryAfterSeconds,
    });
    c.header('Retry-After', String(result.retryAfterSeconds));
    return jsonError(c, ApiErrorCode.RateLimited);
  };
}

async function postTrackEvents(c: Context<AppEnv>) {
  let raw: unknown;
  try {
    raw = JSON.parse(await c.req.text());
  } catch {
    return jsonError(c, ApiErrorCode.InvalidBody);
  }
  const parsed = trackEventsBatchSchema.safeParse(raw);
  if (!parsed.success) {
    logger.debug('track events invalid', {
      issues: parsed.error.issues.map((issue) => ({ path: issue.path.join('.'), code: issue.code })),
    });
    return jsonError(c, ApiErrorCode.InvalidBody);
  }
  await ingestTrackEvents({ events: parsed.data.events });
  return c.body(null, NO_CONTENT_STATUS);
}

export function registerTrackingRoutes(app: Hono<AppEnv>, limiter: RateLimiter = defaultLimiter): void {
  app.use(
    ApiRoute.TrackEvents,
    cors({ origin: '*', allowMethods: ['POST', 'OPTIONS'], allowHeaders: ['Content-Type'], maxAge: PREFLIGHT_MAX_AGE_SECONDS }),
  );
  app.post(
    ApiRoute.TrackEvents,
    trackingGate,
    trackingRateLimit(limiter),
    bodyLimit({ maxSize: TRACK_BODY_MAX_BYTES, onError: (c) => jsonError(c, ApiErrorCode.PayloadTooLarge) }),
    postTrackEvents,
  );
}
