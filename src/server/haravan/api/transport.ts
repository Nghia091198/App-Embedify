import { httpRequest, parseJson, type HttpRequestOptions, type HttpResult } from '../../lib/http/httpClient.js';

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
  const res = await httpRequest(`${host.base}${path}`, {
    service: host.service,
    method: options.method ?? 'GET',
    headers: headersFor(options),
    body: bodyFor(options),
    ...(options.timeoutMs !== undefined ? { timeoutMs: options.timeoutMs } : {}),
  });
  return { ok: res.ok, status: res.status, data: parseJson<T>(res), rawText: res.rawText, error: res.error };
}
