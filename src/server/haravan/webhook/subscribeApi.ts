import { HARAVAN_HOST, haravanRequest } from '../api/transport.js';
import { logger } from '../../lib/logger.js';
import type { HaravanWebhookSubscription, WebhookSubscribeResponse } from '../types/index.js';

/** Đăng ký / huỷ / xem webhook của app cho 1 shop — webhook.haravan.com/api/subscribe. */
const SUBSCRIBE_PATH = '/api/subscribe';

export async function subscribeWebhook(accessToken: string): Promise<boolean> {
  const res = await haravanRequest<WebhookSubscribeResponse>(HARAVAN_HOST.Webhook, SUBSCRIBE_PATH, {
    method: 'POST',
    accessToken,
    json: {},
  });
  const data = res.data ?? {};
  const ok = res.ok && data.error === false;
  if (ok) {
    logger.info('webhook subscribe OK', { message: data.message });
  } else {
    logger.warn('webhook subscribe failed', {
      status: res.status,
      error: res.error,
      message: data.message ?? String(data.error ?? 'unknown'),
    });
  }
  return ok;
}

export async function unsubscribeWebhook(accessToken: string): Promise<boolean> {
  const res = await haravanRequest<unknown>(HARAVAN_HOST.Webhook, SUBSCRIBE_PATH, { method: 'DELETE', accessToken });
  if (!res.ok) logger.warn('webhook unsubscribe failed', { status: res.status, error: res.error });
  return res.ok;
}

export async function listSubscribedWebhooks(accessToken: string): Promise<HaravanWebhookSubscription[]> {
  const res = await haravanRequest<{ data?: HaravanWebhookSubscription[]; error?: boolean }>(
    HARAVAN_HOST.Webhook,
    SUBSCRIBE_PATH,
    { accessToken },
  );
  if (!res.ok) {
    logger.warn('webhook list failed', { status: res.status, error: res.error });
    return [];
  }
  const json = res.data;
  return json && !json.error && Array.isArray(json.data) ? json.data : [];
}
