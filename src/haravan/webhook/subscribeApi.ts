import { logger } from '../../lib/logger.js';

const WEBHOOK_SUBSCRIBE_URL = 'https://webhook.haravan.com/api/subscribe';

export interface HaravanWebhookSubscription {
  id: string;
  event: string;
  url: string;
}

export async function subscribeWebhook(accessToken: string): Promise<boolean> {
  const res = await fetch(WEBHOOK_SUBSCRIBE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({}),
  });
  let data: { error?: boolean | string; message?: string } = {};
  try {
    data = (await res.json()) as { error?: boolean | string; message?: string };
  } catch {
    data = {};
  }
  const ok = res.ok && data.error === false;
  if (!ok) {
    logger.warn('webhook subscribe failed', {
      status: res.status,
      message: data.message ?? String(data.error ?? 'unknown'),
    });
  } else {
    logger.info('webhook subscribe OK', { message: data.message });
  }
  return ok;
}

export async function unsubscribeWebhook(accessToken: string): Promise<boolean> {
  const res = await fetch(WEBHOOK_SUBSCRIBE_URL, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return res.ok;
}

export async function listSubscribedWebhooks(
  accessToken: string,
): Promise<HaravanWebhookSubscription[]> {
  const res = await fetch(WEBHOOK_SUBSCRIBE_URL, {
    method: 'GET',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    logger.warn('webhook list failed', { status: res.status });
    return [];
  }
  let json: { data?: HaravanWebhookSubscription[]; error?: boolean } = {};
  try {
    json = (await res.json()) as { data?: HaravanWebhookSubscription[]; error?: boolean };
  } catch {
    return [];
  }
  if (json.error || !Array.isArray(json.data)) return [];
  return json.data;
}
