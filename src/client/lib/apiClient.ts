/**
 * API client phía trình duyệt cho mọi call `/api/*` của admin app.
 *
 *  - credentials: 'include' mặc định, tự set JSON header khi truyền `json`
 *  - timeout (mặc định 20s), hỗ trợ AbortSignal để huỷ khi component unmount / đổi filter
 *  - gộp GET trùng đang chạy (dedupe) — 2 component gọi cùng URL chỉ tốn 1 request
 *  - GET tự thử lại tối đa 3 lần (chờ 0,8s → 1,6s → 3,2s) khi quá giờ / lỗi mạng / 502-503-504 (Haravan thỉnh thoảng chậm lúc mở app)
 *  - 401 → phát sự kiện `api:unauthorized` (đăng ký bằng onUnauthorized) để xử lý tập trung
 *  - gửi kèm org đang hiển thị; server trả 409 org_mismatch khi tab khác đã đổi shop → phát `api:org-mismatch`
 *  - không throw: luôn trả ApiResult, caller kiểm tra `ok`
 *  - DEV: log từng call ra console + lưu 100 call gần nhất tại `window.__apiLog`, in-flight tại `window.__apiInflight()`
 */

import { ApiErrorCode } from '@/shared/constants/apiErrors';
import { ORG_CONTEXT_HEADER } from '@/shared/constants/orgSession';

export type ApiErrorKind = 'timeout' | 'network' | 'aborted' | 'http' | 'parse';

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  error: ApiErrorKind | null;
  /** `error` / `message` server trả trong body JSON (nếu có). */
  serverError: string | null;
  requestId: string | null;
  durationMs: number;
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Record<string, string | number | boolean | null | undefined> | URLSearchParams;
  json?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** Mặc định true với GET không có signal riêng. */
  dedupe?: boolean;
  /** Mặc định true với GET. */
  retry?: boolean;
  cache?: RequestCache;
}

interface LogEntry {
  at: string;
  method: string;
  url: string;
  status: number;
  ms: number;
  error: ApiErrorKind | null;
  requestId: string | null;
}

const DEFAULT_TIMEOUT_MS = 20_000;
export const API_MAX_RETRIES = 3;
export const API_RETRY_BASE_DELAY_MS = 800;
const RETRYABLE_STATUSES = new Set([502, 503, 504]);
const LOG_LIMIT = 100;
const isDev = Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);

const inflight = new Map<string, Promise<ApiResult<unknown>>>();
const running = new Map<number, { method: string; url: string; startedAt: number }>();
const recent: LogEntry[] = [];
let seq = 0;
let orgContext: string | null = null;

const UNAUTHORIZED_EVENT = 'api:unauthorized';
const ORG_MISMATCH_EVENT = 'api:org-mismatch';
const HTTP_CONFLICT = 409;

export function setApiOrgContext(orgId: string | null): void {
  orgContext = orgId;
}

export function buildUrl(path: string, query?: ApiRequestOptions['query']): string {
  if (!query) return path;
  const qs = query instanceof URLSearchParams ? new URLSearchParams(query) : new URLSearchParams();
  if (!(query instanceof URLSearchParams)) {
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined || v === null || v === '') continue;
      qs.set(k, String(v));
    }
  }
  const s = qs.toString();
  if (!s) return path;
  return `${path}${path.includes('?') ? '&' : '?'}${s}`;
}

function record(entry: LogEntry): void {
  recent.push(entry);
  if (recent.length > LOG_LIMIT) recent.shift();
  const line = `[api] ${entry.method} ${entry.url} → ${entry.error ?? entry.status} (${entry.ms}ms)`;
  if (entry.error && entry.error !== 'aborted') console.warn(line, entry.requestId ? `req:${entry.requestId}` : '');
  else if (isDev) console.debug(line);
}

function emitApiEvent(name: string, url: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(name, { detail: { url } }));
}

function onApiEvent(name: string, cb: (url: string) => void): () => void {
  const handler = (e: Event) => cb((e as CustomEvent<{ url: string }>).detail.url);
  window.addEventListener(name, handler);
  return () => window.removeEventListener(name, handler);
}

/** Đăng ký xử lý khi session hết hạn (vd. gọi /api/auth/refresh hoặc redirect login). Trả hàm huỷ. */
export function onUnauthorized(cb: (url: string) => void): () => void {
  return onApiEvent(UNAUTHORIZED_EVENT, cb);
}

export function onOrgMismatch(cb: (url: string) => void): () => void {
  return onApiEvent(ORG_MISMATCH_EVENT, cb);
}

async function execute<T>(method: string, url: string, opts: ApiRequestOptions): Promise<ApiResult<T>> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, opts.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  opts.signal?.addEventListener('abort', onAbort, { once: true });
  if (opts.signal?.aborted) controller.abort();

  const id = ++seq;
  const startedAt = Date.now();
  running.set(id, { method, url, startedAt });

  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.json !== undefined) headers['Content-Type'] = 'application/json';
  if (orgContext) headers[ORG_CONTEXT_HEADER] = orgContext;

  let result: ApiResult<T>;
  try {
    const res = await fetch(url, {
      method,
      credentials: 'include',
      headers,
      body: opts.json !== undefined ? JSON.stringify(opts.json) : undefined,
      signal: controller.signal,
      cache: opts.cache,
    });
    const text = await res.text();
    let data: T | null = null;
    let parseFailed = false;
    if (text) {
      try {
        data = JSON.parse(text) as T;
      } catch {
        parseFailed = true;
      }
    }
    const body = (data ?? {}) as { error?: unknown; message?: unknown };
    const serverError =
      !res.ok && (typeof body.error === 'string' || typeof body.message === 'string')
        ? String(body.error ?? body.message)
        : null;
    result = {
      ok: res.ok && !parseFailed,
      status: res.status,
      data,
      error: !res.ok ? 'http' : parseFailed ? 'parse' : null,
      serverError,
      requestId: res.headers.get('x-request-id'),
      durationMs: Date.now() - startedAt,
    };
    if (res.status === 401) emitApiEvent(UNAUTHORIZED_EVENT, url);
    if (res.status === HTTP_CONFLICT && serverError === ApiErrorCode.OrgMismatch) emitApiEvent(ORG_MISMATCH_EVENT, url);
  } catch {
    result = {
      ok: false,
      status: 0,
      data: null,
      error: timedOut ? 'timeout' : opts.signal?.aborted ? 'aborted' : 'network',
      serverError: null,
      requestId: null,
      durationMs: Date.now() - startedAt,
    };
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onAbort);
    running.delete(id);
  }

  record({
    at: new Date(startedAt).toISOString(),
    method,
    url,
    status: result.status,
    ms: result.durationMs,
    error: result.error,
    requestId: result.requestId,
  });
  return result;
}

function isRetryable(result: ApiResult<unknown>): boolean {
  return result.error === 'timeout' || result.error === 'network' || RETRYABLE_STATUSES.has(result.status);
}

export function retryDelayMs(retry: number): number {
  return API_RETRY_BASE_DELAY_MS * 2 ** (retry - 1);
}

function waitBeforeRetry(retry: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, retryDelayMs(retry));
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}

async function executeWithRetry<T>(method: string, url: string, opts: ApiRequestOptions): Promise<ApiResult<T>> {
  let result = await execute<T>(method, url, opts);
  if (!(opts.retry ?? method === 'GET')) return result;
  for (let retry = 1; retry <= API_MAX_RETRIES; retry += 1) {
    if (!isRetryable(result) || opts.signal?.aborted) return result;
    await waitBeforeRetry(retry, opts.signal);
    if (opts.signal?.aborted) return result;
    result = await execute<T>(method, url, opts);
  }
  return result;
}

export function apiRequest<T>(path: string, opts: ApiRequestOptions = {}): Promise<ApiResult<T>> {
  const method = opts.method ?? (opts.json !== undefined ? 'POST' : 'GET');
  const url = buildUrl(path, opts.query);
  const dedupe = opts.dedupe ?? (method === 'GET' && !opts.signal);
  if (!dedupe) return executeWithRetry<T>(method, url, opts);

  const key = `${method} ${url}`;
  const existing = inflight.get(key);
  if (existing) return existing as Promise<ApiResult<T>>;
  const p = executeWithRetry<T>(method, url, opts).finally(() => inflight.delete(key));
  inflight.set(key, p as Promise<ApiResult<unknown>>);
  return p;
}

export const api = {
  get: <T>(path: string, opts?: Omit<ApiRequestOptions, 'method' | 'json'>) => apiRequest<T>(path, { ...opts, method: 'GET' }),
  post: <T>(path: string, json?: unknown, opts?: Omit<ApiRequestOptions, 'method' | 'json'>) =>
    apiRequest<T>(path, { ...opts, method: 'POST', json: json ?? {} }),
  put: <T>(path: string, json?: unknown, opts?: Omit<ApiRequestOptions, 'method' | 'json'>) =>
    apiRequest<T>(path, { ...opts, method: 'PUT', json: json ?? {} }),
  delete: <T>(path: string, opts?: Omit<ApiRequestOptions, 'method' | 'json'>) => apiRequest<T>(path, { ...opts, method: 'DELETE' }),
};

/** Debug: danh sách call đang chạy + 100 call gần nhất. */
export function apiDebugSnapshot() {
  const now = Date.now();
  return {
    inflight: [...running.values()].map((r) => ({ ...r, runningMs: now - r.startedAt })),
    recent: [...recent],
  };
}

if (isDev && typeof window !== 'undefined') {
  const w = window as unknown as Record<string, unknown>;
  w.__apiLog = recent;
  w.__apiInflight = () => apiDebugSnapshot().inflight;
}
