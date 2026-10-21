import { logger, type LogContext } from '../logger.js';
import { getRequestContext } from '../requestContext.js';
import { apiMonitor, normalizeEndpoint } from './apiMonitor.js';

/**
 * HTTP client dùng chung cho mọi API outbound phía server.
 *
 *  - Timeout mặc định 15s (AbortController), có thể truyền thêm `signal` của caller
 *  - Retry có backoff + jitter, tôn trọng header Retry-After
 *      + method idempotent (GET/HEAD/PUT/DELETE/OPTIONS): retry khi network error, timeout, 429, 502, 503, 504
 *      + POST/PATCH: chỉ retry khi 429 (server chưa xử lý request)
 *  - Log mỗi call (service, method, endpoint đã chuẩn hoá, status, ms, attempt) — KHÔNG log query/body/token
 *  - Đăng ký vào apiMonitor để xem in-flight + thống kê
 *  - Không throw với lỗi HTTP/network: luôn trả HttpResult, caller kiểm tra `ok`
 */

export type HttpErrorKind = 'timeout' | 'network' | 'aborted';

export interface RetryOptions {
  attempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
}

export interface HttpRequestOptions extends Omit<RequestInit, 'signal'> {
  /** Tên nhóm API để thống kê, vd. 'haravan-api', 'haravan-accounts'. */
  service: string;
  timeoutMs?: number;
  retry?: RetryOptions | false;
  signal?: AbortSignal;
  /** Ngưỡng log cảnh báo chậm (ms). */
  slowMs?: number;
}

export interface HttpResult {
  ok: boolean;
  status: number;
  headers: Headers | null;
  rawText: string;
  durationMs: number;
  attempts: number;
  error: HttpErrorKind | null;
}

const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_SLOW_MS = 3_000;
const IDEMPOTENT = new Set(['GET', 'HEAD', 'PUT', 'DELETE', 'OPTIONS']);
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

/** Không gọi logger.child() lúc import để tương thích với các test đang mock logger. */
const log = {
  debug: (msg: string, ctx?: LogContext) => logger.debug(msg, { module: 'http', ...ctx }),
  info: (msg: string, ctx?: LogContext) => logger.info(msg, { module: 'http', ...ctx }),
  warn: (msg: string, ctx?: LogContext) => logger.warn(msg, { module: 'http', ...ctx }),
  error: (msg: string, ctx?: LogContext) => logger.error(msg, { module: 'http', ...ctx }),
};

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(t);
        resolve();
      },
      { once: true },
    );
  });
}

function parseRetryAfterMs(headers: Headers | null): number | null {
  const v = headers?.get('retry-after');
  if (!v) return null;
  const secs = Number(v);
  if (Number.isFinite(secs)) return Math.max(0, secs * 1000);
  const at = Date.parse(v);
  return Number.isNaN(at) ? null : Math.max(0, at - Date.now());
}

export function computeBackoffMs(attempt: number, base: number, max: number, retryAfterMs: number | null): number {
  if (retryAfterMs != null) return Math.min(max, retryAfterMs);
  const exp = base * 2 ** (attempt - 1);
  const jitter = Math.random() * base;
  return Math.min(max, Math.round(exp + jitter));
}

function shouldRetry(method: string, status: number, error: HttpErrorKind | null): boolean {
  if (error === 'aborted') return false;
  if (status === 429) return true;
  if (!IDEMPOTENT.has(method)) return false;
  if (error === 'timeout' || error === 'network') return true;
  return RETRYABLE_STATUS.has(status);
}

function bodyIsReplayable(body: RequestInit['body']): boolean {
  return body == null || typeof body === 'string' || body instanceof URLSearchParams;
}

export async function httpRequest(url: string, opts: HttpRequestOptions): Promise<HttpResult> {
  const { service, timeoutMs = DEFAULT_TIMEOUT_MS, retry, signal: callerSignal, slowMs = DEFAULT_SLOW_MS, ...init } = opts;
  const method = (init.method ?? 'GET').toUpperCase();
  const endpoint = normalizeEndpoint(url);
  const maxAttempts = retry === false || !bodyIsReplayable(init.body) ? 1 : Math.max(1, retry?.attempts ?? 3);
  const baseDelayMs = (retry || undefined)?.baseDelayMs ?? 300;
  const maxDelayMs = (retry || undefined)?.maxDelayMs ?? 10_000;

  const reqCtx = getRequestContext();
  const monitorId = apiMonitor.start({
    service,
    method,
    endpoint,
    attempt: 1,
    requestId: reqCtx?.requestId,
    orgId: reqCtx?.orgId,
  });

  const startedAll = Date.now();
  let last: HttpResult = { ok: false, status: 0, headers: null, rawText: '', durationMs: 0, attempts: 0, error: null };

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    apiMonitor.updateAttempt(monitorId, attempt);
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    const onCallerAbort = () => controller.abort();
    callerSignal?.addEventListener('abort', onCallerAbort, { once: true });

    const started = Date.now();
    try {
      if (callerSignal?.aborted) controller.abort();
      const res = await fetch(url, { ...init, method, signal: controller.signal });
      const rawText = await res.text();
      last = {
        ok: res.ok,
        status: res.status,
        headers: res.headers,
        rawText,
        durationMs: Date.now() - started,
        attempts: attempt,
        error: null,
      };
    } catch (err) {
      const kind: HttpErrorKind = timedOut ? 'timeout' : callerSignal?.aborted ? 'aborted' : 'network';
      last = { ok: false, status: 0, headers: null, rawText: '', durationMs: Date.now() - started, attempts: attempt, error: kind };
      if (kind === 'network') log.debug('http network error', { service, method, endpoint, attempt, err });
    } finally {
      clearTimeout(timer);
      callerSignal?.removeEventListener('abort', onCallerAbort);
    }

    if (last.ok || attempt === maxAttempts || !shouldRetry(method, last.status, last.error)) break;

    const delay = computeBackoffMs(attempt, baseDelayMs, maxDelayMs, parseRetryAfterMs(last.headers));
    log.warn('http retry', {
      service,
      method,
      endpoint,
      status: last.status,
      error: last.error,
      attempt,
      next_delay_ms: delay,
    });
    await sleep(delay, callerSignal);
    if (callerSignal?.aborted) {
      last = { ...last, error: 'aborted' };
      break;
    }
  }

  const totalMs = Date.now() - startedAll;
  const result: HttpResult = { ...last, durationMs: totalMs };
  apiMonitor.finish(monitorId, {
    status: result.status,
    durationMs: totalMs,
    ok: result.ok,
    retries: Math.max(0, result.attempts - 1),
    error: result.error,
  });

  const fields = {
    service,
    method,
    endpoint,
    status: result.status,
    ms: totalMs,
    attempts: result.attempts,
    ...(result.error ? { error: result.error } : {}),
    // Haravan (API kiểu Shopify) có thể trả header giới hạn call — log nếu có.
    ...(result.headers?.get('x-haravan-api-call-limit')
      ? { call_limit: result.headers.get('x-haravan-api-call-limit') }
      : {}),
  };

  if (result.error === 'aborted') log.debug('http aborted', fields);
  else if (result.status === 0 || result.status >= 500) log.error('http failed', fields);
  else if (result.status === 404) log.info('http not found', fields);
  else if (result.status >= 400) log.warn('http client error', { ...fields, body: result.rawText.slice(0, 300) });
  else if (totalMs >= slowMs) log.warn('http slow', fields);
  else log.debug('http ok', fields);

  return result;
}

/** Tiện ích: parse JSON an toàn từ HttpResult. */
export function parseJson<T>(result: HttpResult): T | null {
  if (!result.rawText) return null;
  try {
    return JSON.parse(result.rawText) as T;
  } catch {
    return null;
  }
}
