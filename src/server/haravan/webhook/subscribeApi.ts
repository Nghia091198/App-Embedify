import { haravanWebhookRequest } from '../../lib/http/haravanClient.js';
import { logger } from '../../lib/logger.js';

export interface HaravanWebhookSubscription {
  id: string;
  event: string;
  url: string;
}

type SubscribeResponse = { error?: boolean | string; message?: string };

export async function subscribeWebhook(accessToken: string): Promise<boolean> {
  const res = await haravanWebhookRequest<SubscribeResponse>('POST', accessToken, {});
  const data = res.data ?? {};
  const ok = res.ok && data.error === false;
  if (!ok) {
    logger.warn('webhook subscribe failed', {
      status: res.status,
      error: res.error,
      message: data.message ?? String(data.error ?? 'unknown'),
    });
  } else {
    logger.info('webhook subscribe OK', { message: data.message });
  }
  return ok;
}

export async function unsubscribeWebhook(accessToken: string): Promise<boolean> {
  const res = await haravanWebhookRequest<unknown>('DELETE', accessToken);
  if (!res.ok) logger.warn('webhook unsubscribe failed', { status: res.status, error: res.error });
  return res.ok;
}

export async function listSubscribedWebhooks(
  accessToken: string,
): Promise<HaravanWebhookSubscription[]> {
  const res = await haravanWebhookRequest<{ data?: HaravanWebhookSubscription[]; error?: boolean }>(
    'GET',
    accessToken,
  );
  if (!res.ok) {
    logger.warn('webhook list failed', { status: res.status, error: res.error });
    return [];
  }
  const json = res.data;
  if (!json || json.error || !Array.isArray(json.data)) return [];
  return json.data;
}
