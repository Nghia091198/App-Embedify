import type { Response } from 'express';
import cookieParser from 'cookie-parser';
import express from 'express';
import { logger } from '../lib/logger.js';
import { apiStatsHandler } from '../server/apiStatsRoute.js';
import { errorHandler, requestLogger } from '../server/requestLogger.js';
import type { HaravanRequest } from './authMiddleware.js';
import { loadHaravanSession } from './authMiddleware.js';
import { bindSupabaseHandler } from './oauth/bindSupabase.js';
import { callbackHandler } from './oauth/callback.js';
import { crawlerContextHandler } from './oauth/crawlerContext.js';
import { installHandler } from './oauth/install.js';
import { loginHandler } from './oauth/login.js';
import { logoutHandler } from './oauth/logout.js';
import { meHandler } from './oauth/me.js';
import { refreshHandler } from './oauth/refresh.js';
import { HARAVAN_OAUTH_CALLBACK_PATH } from './shared/oauthCallbackPaths.js';
import { haravanOAuthRawBodyMiddleware } from './shared/haravanOAuthRawBody.js';
import { createWebhookRouter } from './webhook/index.js';
import { WEBHOOK_TOPICS_ACTIVE } from './webhook/registry.js';
import {
  listSubscribedWebhooks,
  subscribeWebhook,
  unsubscribeWebhook,
} from './webhook/subscribeApi.js';
import { registerWidgetRoutes } from '../widget/registerRoutes.js';

function asyncHandler(
  fn: (req: HaravanRequest, res: Response) => void | Promise<void>,
): (req: HaravanRequest, res: Response) => void {
  return (req, res) => {
    void Promise.resolve(fn(req, res)).catch((err: unknown) => {
      logger.error('route handler failed', { route: req.path, method: req.method, err });
      if (!res.headersSent) res.status(500).json({ error: 'internal_error' });
    });
  };
}

export function createHaravanApp(): express.Express {
  const haravanOAuthBody = haravanOAuthRawBodyMiddleware();

  const app = express();
  app.disable('x-powered-by');
  app.use(cookieParser());
  app.use(requestLogger);

  const auth = express.Router();
  auth.get('/install', (req, res) => void installHandler(req, res));
  auth.get('/login', loginHandler);
  auth.post('/callback', haravanOAuthBody, (req, res) => void callbackHandler(req, res));
  auth.get('/me', loadHaravanSession, asyncHandler(meHandler));
  auth.get('/crawler-context', loadHaravanSession, asyncHandler(crawlerContextHandler));
  auth.post('/refresh', loadHaravanSession, asyncHandler(refreshHandler));
  auth.post('/logout', logoutHandler);
  auth.post('/bind-supabase', express.json(), loadHaravanSession, asyncHandler(bindSupabaseHandler));
  app.use('/api/auth', auth);
  app.post(HARAVAN_OAUTH_CALLBACK_PATH, haravanOAuthBody, (req, res) =>
    void callbackHandler(req, res),
  );

  app.use('/hook', createWebhookRouter());

  app.post('/api/webhook/subscribe', loadHaravanSession, asyncHandler(subscribeHandler));
  app.delete('/api/webhook/subscribe', loadHaravanSession, asyncHandler(unsubscribeHandler));
  app.get('/api/webhook/status', loadHaravanSession, asyncHandler(webhookStatusHandler));

  app.get('/api/internal/api-stats', apiStatsHandler);

  registerWidgetRoutes(app);

  app.use(errorHandler);

  return app;
}

async function subscribeHandler(req: HaravanRequest, res: Response): Promise<void> {
  const token = req.haravanSession?.access_token;
  if (!token) {
    res.status(401).json({ error: 'unauthorized' });
    return;
  }
  const ok = await subscribeWebhook(token);
  res.json({ ok });
}

async function unsubscribeHandler(req: HaravanRequest, res: Response): Promise<void> {
  const token = req.haravanSession?.access_token;
  if (!token) {
    res.status(401).json({ error: 'unauthorized' });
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
