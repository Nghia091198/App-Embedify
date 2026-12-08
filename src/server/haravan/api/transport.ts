import { httpRequest, parseJson, type HttpRequestOptions, type HttpResult } from '../../lib/http/httpClient.js';
import { logger } from '../../lib/logger.js';
import { currentCallPriority } from './callPriority.js';
import { ShopCallGate } from './shopCallGate.js';

/**
 * Điểm gọi HTTP DUY NHẤT tới các domain của Haravan. Mỗi host có tên service riêng để log / thống kê.
 * Không throw: lỗi mạng trả `{ ok: false, status: 0, error }`. Timeout / retry / log do httpClient đảm nhiệm.
 */

export const HARAVAN_HOST = {
  /** Open API (Omni): /com/*, /web/* */
  Api: { base: 'https://apis.haravan.com', service: 'haravan-api' },
  /** OAuth: /connect/token, /connect/userinfo */
  Accounts: { base: 'https://accounts.haravan.com', service: 'haravan-accounts' },
  /** Đăng ký webhook: /api/subscribe */
  Webhook: { base: 'https://webhook.haravan.com', service: 'haravan-webhook' },
} as const;

export type HaravanHost = (typeof HARAVAN_HOST)[keyof typeof HARAVAN_HOST];

/** Haravan giới hạn tốc độ gọi API theo từng shop: gọi dồn thì bị trả 429 và mọi request của shop cùng chậm. */
export const HARAVAN_MAX_CONCURRENT_PER_SHOP = 4;
export const HARAVAN_MAX_BACKGROUND_PER_SHOP = 1;
const SLOW_QUEUE_WAIT_MS = 1_000;

export const haravanCallGate = new ShopCallGate({
  maxConcurrent: HARAVAN_MAX_CONCURRENT_PER_SHOP,
  maxBackground: HARAVAN_MAX_BACKGROUND_PER_SHOP,
});

export interface HaravanRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  /** Bearer token. Bỏ trống cho /connect/token (xác thực bằng client_secret trong form). */
  accessToken?: string;
  /** Body JSON. */
  json?: unknown;
  /** Body form-urlencoded (OAuth). Không dùng cùng `json`. */
  form?: URLSearchParams;
  timeoutMs?: HttpRequestOptions['timeoutMs'];
}

export interface HaravanResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  rawText: string;
  error: HttpResult['error'];
}

function headersFor({ accessToken, json, form }: HaravanRequestOptions): Record<string, string> {
  return {
    Accept: 'application/json',
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
  };
}

function bodyFor({ json, form }: HaravanRequestOptions): string | undefined {
  if (form) return form.toString();
  if (json !== undefined) return JSON.stringify(json);
  return undefined;
}

export async function haravanRequest<T>(
  host: HaravanHost,
  path: string,
  options: HaravanRequestOptions = {},
): Promise<HaravanResult<T>> {
  const send = () =>
    httpRequest(`${host.base}${path}`, {
      service: host.service,
      method: options.method ?? 'GET',
      headers: headersFor(options),
      body: bodyFor(options),
      ...(options.timeoutMs !== undefined ? { timeoutMs: options.timeoutMs } : {}),
    });
  const res = options.accessToken ? await sendThroughShopGate(options.accessToken, host, send) : await send();
  return { ok: res.ok, status: res.status, data: parseJson<T>(res), rawText: res.rawText, error: res.error };
}

async function sendThroughShopGate(accessToken: string, host: HaravanHost, send: () => Promise<HttpResult>): Promise<HttpResult> {
  const priority = currentCallPriority();
  const queuedAt = Date.now();
  const release = await haravanCallGate.acquire(accessToken, priority);
  const waitedMs = Date.now() - queuedAt;
  if (waitedMs >= SLOW_QUEUE_WAIT_MS) logger.info('haravan call waited for shop slot', { service: host.service, priority, waited_ms: waitedMs });
  try {
    return await send();
  } finally {
    release();
  }
}
