import { timingSafeEqual } from 'node:crypto';
import { zValidator } from '@hono/zod-validator';
import type { Hono, MiddlewareHandler } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { ApiErrorCode } from '../../shared/constants/apiErrors.js';
import { ApiRoute } from '../../shared/constants/apiRoutes.js';
import { SUPPORT_SEND_RATE_LIMIT, SUPPORT_SEND_RATE_WINDOW_MS } from '../../shared/constants/support.js';
import { confirmFeedbackBodySchema, sendSupportMessageBodySchema, supportMessagesQuerySchema } from '../../shared/schemas/support.js';
import { FeedbackStatus } from '../../shared/constants/opsHub.js';
import type { ConfirmFeedbackResponse, SupportMessagesResponse } from '../../shared/types/support.js';
import { findOpenFeedback, getFeedback } from '../db/feedback.js';
import { listSupportMessages } from '../db/supportMessages.js';
import type { AppEnv } from '../hono/env.js';
import { jsonError } from '../hono/errors.js';
import { getShopSession, requireSession } from '../hono/middleware/session.js';
import { validationHook } from '../hono/validation.js';
import { logger } from '../lib/logger.js';
import { createRateLimiter, type RateLimiter } from '../lib/rateLimit.js';
import { getSupportChatConfig } from './config.js';
import { changeFeedbackStatus, toFeedbackView } from './feedback.js';
import { handleTelegramUpdate, sendMerchantMessage } from './supportChat.js';
import { telegramUpdateSchema } from './telegramUpdate.js';

/** Header Telegram gửi kèm mỗi update, đúng giá trị `secret_token` đã khai lúc setWebhook. */
const TELEGRAM_SECRET_HEADER = 'x-telegram-bot-api-secret-token';
const TELEGRAM_WEBHOOK_MAX_BYTES = 64 * 1024;
const RATE_LIMIT_MAX_ORGS = 10_000;

function sameSecret(received: string | undefined, expected: string): boolean {
  if (!received) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const requireTelegramSecret: MiddlewareHandler<AppEnv> = async function requireTelegramSecret(c, next) {
  const config = getSupportChatConfig();
  if (!config.enabled) return jsonError(c, ApiErrorCode.NotFound);
  if (!sameSecret(c.req.header(TELEGRAM_SECRET_HEADER), config.webhookSecret)) return jsonError(c, ApiErrorCode.Unauthorized);
  await next();
};

export function registerSupportRoutes(app: Hono<AppEnv>, limiter: RateLimiter = createRateLimiter({
  limit: SUPPORT_SEND_RATE_LIMIT,
  windowMs: SUPPORT_SEND_RATE_WINDOW_MS,
  maxKeys: RATE_LIMIT_MAX_ORGS,
})): void {
  app.use(ApiRoute.AdminSupportMessages, requireSession());
  app.use(ApiRoute.AdminSupportFeedbackConfirm, requireSession());

  app.get(
    ApiRoute.AdminSupportMessages,
    zValidator('query', supportMessagesQuerySchema, validationHook),
    async function getSupportMessages(c) {
      const shop = getShopSession(c);
      if (!shop) return jsonError(c, ApiErrorCode.NoOrg);
      c.header('Cache-Control', 'no-store');
      if (!getSupportChatConfig().enabled) return c.json<SupportMessagesResponse>({ enabled: false, messages: [], feedback: null });
      try {
        const [messages, feedback] = await Promise.all([
          listSupportMessages(shop.orgId, c.req.valid('query').after),
          findOpenFeedback(shop.orgId).catch(() => null),
        ]);
        return c.json<SupportMessagesResponse>({ enabled: true, messages, feedback: feedback ? toFeedbackView(feedback) : null });
      } catch (err) {
        logger('getSupportMessages', ApiRoute.AdminSupportMessages, err, { org_id: shop.orgId });
        return jsonError(c, ApiErrorCode.ServiceUnavailable);
      }
    },
  );

  app.post(
    ApiRoute.AdminSupportMessages,
    zValidator('json', sendSupportMessageBodySchema, validationHook),
    async function postSupportMessage(c) {
      const shop = getShopSession(c);
      if (!shop) return jsonError(c, ApiErrorCode.NoOrg);
      const config = getSupportChatConfig();
      if (!config.enabled) return jsonError(c, ApiErrorCode.ServiceUnavailable);
      if (!limiter.hit(shop.orgId).allowed) return jsonError(c, ApiErrorCode.RateLimited);
      try {
        const message = await sendMerchantMessage({ shop, body: c.req.valid('json').body, config });
        return c.json({ message });
      } catch (err) {
        logger('postSupportMessage', ApiRoute.AdminSupportMessages, err, { org_id: shop.orgId });
        return jsonError(c, ApiErrorCode.ServiceUnavailable);
      }
    },
  );

  app.post(
    ApiRoute.AdminSupportFeedbackConfirm,
    zValidator('json', confirmFeedbackBodySchema, validationHook),
    async function confirmFeedback(c) {
      const shop = getShopSession(c);
      if (!shop) return jsonError(c, ApiErrorCode.NoOrg);
      const { feedback_id: feedbackId, resolved } = c.req.valid('json');
      try {
        const feedback = await getFeedback(shop.orgId, feedbackId);
        if (!feedback) return jsonError(c, ApiErrorCode.NotFound);
        const next = resolved ? FeedbackStatus.Confirmed : FeedbackStatus.WaitingReply;
        const note = resolved ? 'Shop xác nhận đã ổn' : 'Shop báo vẫn còn lỗi';
        const updated = await changeFeedbackStatus(feedback, next, note);
        return c.json<ConfirmFeedbackResponse>({ feedback: toFeedbackView(updated) });
      } catch (err) {
        logger('confirmFeedback', ApiRoute.AdminSupportFeedbackConfirm, err, { org_id: shop.orgId });
        return jsonError(c, ApiErrorCode.ServiceUnavailable);
      }
    },
  );

  app.post(
    ApiRoute.TelegramWebhook,
    bodyLimit({ maxSize: TELEGRAM_WEBHOOK_MAX_BYTES, onError: (c) => jsonError(c, ApiErrorCode.PayloadTooLarge) }),
    requireTelegramSecret,
    async function telegramWebhook(c) {
      const parsed = telegramUpdateSchema.safeParse(await c.req.json().catch(() => null));
      if (!parsed.success) return c.json({ ok: true });
      try {
        const outcome = await handleTelegramUpdate(parsed.data, getSupportChatConfig());
        logger.info('telegram update handled', { outcome });
        return c.json({ ok: true });
      } catch (err) {
        logger('telegramWebhook', ApiRoute.TelegramWebhook, err);
        return jsonError(c, ApiErrorCode.ServiceUnavailable);
      }
    },
  );
}
