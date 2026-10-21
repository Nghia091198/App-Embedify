import { httpRequest, parseJson, type HttpRequestOptions, type HttpResult } from '../../lib/http/httpClient.js';

/**
 * Điểm gọi DUY NHẤT tới các domain của Haravan. Mỗi service có tên riêng để thống kê:
 *   haravan-api       → https://apis.haravan.com      (com/web REST)
 *   haravan-accounts  → https://accounts.haravan.com  (OAuth token, userinfo)
 *   haravan-webhook   → https://webhook.haravan.com   (subscribe webhook)
 */
const HARAVAN_API_BASE = 'https://apis.haravan.com';
const HARAVAN_ACCOUNTS_BASE = 'https://accounts.haravan.com';
const HARAVAN_WEBHOOK_BASE = 'https://webhook.haravan.com';

type CallOptions = Omit<HttpRequestOptions, 'service'>;

/** Header chuẩn cho mọi call Haravan — sửa ở đây là áp dụng cho toàn app. */
function haravanHeaders(
  accessToken: string,
  contentType: 'json' | 'form' | 'none' = 'json',
  extra?: Record<string, string>,
): Record<string, string> {
  return {
    Authorization: `Bearer ${accessToken}`,
    Accept: 'application/json',
    ...(contentType === 'json' ? { 'Content-Type': 'application/json' } : {}),
    ...(contentType === 'form' ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
    ...(extra ?? {}),
  };
}

export interface HaravanJsonResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  rawText: string;
  error: HttpResult['error'];
}

/**
 * GET/PUT/POST/DELETE tới apis.haravan.com với header chuẩn. Code nghiệp vụ dùng createOmniClient (api/client.ts), không gọi trực tiếp.
 * Khác biệt: có timeout/retry/log, và lỗi network trả `{ ok:false, status:0 }` thay vì throw.
 */
export async function haravanJson<T>(
  path: string,
  accessToken: string,
  init?: CallOptions,
): Promise<HaravanJsonResult<T>> {
  const res = await httpRequest(`${HARAVAN_API_BASE}${path}`, {
    ...init,
    service: 'haravan-api',
    headers: haravanHeaders(accessToken, 'json', init?.headers as Record<string, string> | undefined),
  });
  return { ok: res.ok, status: res.status, data: parseJson<T>(res), rawText: res.rawText, error: res.error };
}

/** POST form tới accounts.haravan.com/connect/token (exchange code / refresh token). */
export async function haravanTokenRequest<T>(form: URLSearchParams, init?: CallOptions): Promise<HaravanJsonResult<T>> {
  const res = await httpRequest(`${HARAVAN_ACCOUNTS_BASE}/connect/token`, {
    timeoutMs: 10_000,
    ...init,
    service: 'haravan-accounts',
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });
  return { ok: res.ok, status: res.status, data: parseJson<T>(res), rawText: res.rawText, error: res.error };
}

export async function haravanUserInfo<T>(accessToken: string, init?: CallOptions): Promise<HaravanJsonResult<T>> {
  const res = await httpRequest(`${HARAVAN_ACCOUNTS_BASE}/connect/userinfo`, {
    timeoutMs: 8_000,
    ...init,
    service: 'haravan-accounts',
    headers: haravanHeaders(accessToken, 'none'),
  });
  return { ok: res.ok, status: res.status, data: parseJson<T>(res), rawText: res.rawText, error: res.error };
}

export async function haravanWebhookRequest<T>(
  method: 'GET' | 'POST' | 'DELETE',
  accessToken: string,
  body?: unknown,
): Promise<HaravanJsonResult<T>> {
  const res = await httpRequest(`${HARAVAN_WEBHOOK_BASE}/api/subscribe`, {
    service: 'haravan-webhook',
    method,
    headers: haravanHeaders(accessToken, body !== undefined ? 'json' : 'none'),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { ok: res.ok, status: res.status, data: parseJson<T>(res), rawText: res.rawText, error: res.error };
}
