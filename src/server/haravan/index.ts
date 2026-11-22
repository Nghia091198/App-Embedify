import type { Response } from 'express';
import cookieParser from 'cookie-parser';
import express from 'express';
import { logger } from '../lib/logger.js';
import { sendError } from '../lib/http/sendError.js';
import { ApiErrorCode } from '../../shared/constants/apiErrors.js';
import { ApiRoute } from '../../shared/constants/apiRoutes.js';
import { apiStatsHandler } from '../apiStatsRoute.js';
import { errorHandler, requestLogger } from '../requestLogger.js';
import { registerAuthRoutes } from './auth/routes.js';
import { loadHaravanSession } from './auth/session.js';
import type { HaravanRequest } from './types/index.js';
import { createWebhookRouter } from './webhook/index.js';
import { WEBHOOK_TOPICS_ACTIVE } from './webhook/registry.js';
import {
  listSubscribedWebhooks,
  subscribeWebhook,
  unsubscribeWebhook,
} from './webhook/subscribeApi.js';
import { registerWidgetRoutes } from '../widget/registerRoutes.js';
import { buildHonoApp, HONO_ROUTES } from '../hono/app.js';
import { honoBridge } from '../hono/expressBridge.js';

function asyncHandler(
  fn: (req: HaravanRequest, res: Response) => void | Promise<void>,
): (req: HaravanRequest, res: Response) => void {
  return (req, res) => {
    void Promise.resolve(fn(req, res)).catch((err: unknown) => {
      const pattern: unknown = req.route?.path;
      logger(fn.name || 'anonymousHandler', typeof pattern === 'string' ? pattern : req.path, err);
      if (!res.headersSent) sendError(res, ApiErrorCode.InternalError, { request_id: res.getHeader('x-request-id') ?? null });
    });
  };
}

export function createHaravanApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(cookieParser());
  app.use(requestLogger);

  const toHono = honoBridge(buildHonoApp());
  for (const path of HONO_ROUTES) app.all(path, toHono);

  registerAuthRoutes(app);

  app.use('/hook', createWebhookRouter());

  app.post(ApiRoute.WebhookSubscribe, loadHaravanSession, asyncHandler(subscribeHandler));
  app.delete(ApiRoute.WebhookSubscribe, loadHaravanSession, asyncHandler(unsubscribeHandler));
  app.get(ApiRoute.WebhookStatus, loadHaravanSession, asyncHandler(webhookStatusHandler));

  app.get(ApiRoute.InternalApiStats, apiStatsHandler);

  registerWidgetRoutes(app);

  app.use(errorHandler);

  return app;
}

async function subscribeHandler(req: HaravanRequest, res: Response): Promise<void> {
  const token = req.haravanSession?.access_token;
  if (!token) {
    sendError(res, ApiErrorCode.Unauthorized);
    return;
  }
  const ok = await subscribeWebhook(token);
  res.json({ ok });
}

async function unsubscribeHandler(req: HaravanRequest, res: Response): Promise<void> {
  const token = req.haravanSession?.access_token;
  if (!token) {
    sendError(res, ApiErrorCode.Unauthorized);
    return;
  }
  const ok = await unsubscribeWebhook(token);
  res.json({ ok });
}

async function webhookStatusHandler(req: HaravanRequest, res: Response): Promise<void> {
  const token = req.haravanSession?.access_token;
  const subscribed =
    token != null ? await listSubscribedWebhooks(token).catch(() => []) : [];
  res.json({
    topics_expected: WEBHOOK_TOPICS_ACTIVE,
    subscribed,
    has_app_uninstalled: subscribed.some((s) => s.event === 'app/uninstalled'),
  });
}
