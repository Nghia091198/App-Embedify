import { getRequestContext } from './requestContext.js';

/**
 * Logger tập trung cho server.
 *
 * ENV:
 *  - LOG_LEVEL  = debug | info | warn | error | silent   (mặc định: debug ở dev, info ở production)
 *  - LOG_FORMAT = pretty | json                          (mặc định: pretty ở dev, json ở production)
 *
 * Tự động:
 *  - gắn request_id / org_id từ request đang xử lý (AsyncLocalStorage)
 *  - ẩn các field nhạy cảm (token, secret, password, authorization, cookie…)
 *  - serialize Error (name, message, stack, cause)
 *
 * API giữ nguyên như bản cũ: logger.info(msg, ctx) / warn / error / debug.
 * Thêm: logger.child({ module: 'webhook' }) để bind context cố định.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
type LevelSetting = LogLevel | 'silent';

export interface LogContext {
  org_id?: string | null;
  content_type?: string;
  content_id?: string;
  route?: string;
  err?: unknown;
  [key: string]: unknown;
}

export interface Logger {
  /**
   * Log tại MỘT hàm xử lý API — cú pháp chuẩn để điều tra sự cố:
   *   logger('adminPostBlocks', ApiRoute.AdminBlocks, err)          → mức error, kèm stack
   *   logger('adminPostBlocks', ApiRoute.AdminBlocks, err, { org_id })
   *   logger('adminPostBlocks', ApiRoute.AdminBlocks)                → mức info (mốc xử lý)
   * Ghi thành field `fn` + `api` → lọc log theo hàm hoặc theo endpoint.
   */
  (fn: string, api: string, err?: unknown, ctx?: LogContext): void;
  debug(msg: string, ctx?: LogContext): void;
  info(msg: string, ctx?: LogContext): void;
  warn(msg: string, ctx?: LogContext): void;
  error(msg: string, ctx?: LogContext): void;
  child(bindings: LogContext): Logger;
}

const LEVEL_RANK: Record<LevelSetting, number> = { debug: 10, info: 20, warn: 30, error: 40, silent: 99 };

const isProd = process.env.NODE_ENV === 'production';

function readLevel(): LevelSetting {
  const raw = process.env.LOG_LEVEL?.trim().toLowerCase();
  if (raw && raw in LEVEL_RANK) return raw as LevelSetting;
  return isProd ? 'info' : 'debug';
}

function readFormat(): 'json' | 'pretty' {
  const raw = process.env.LOG_FORMAT?.trim().toLowerCase();
  if (raw === 'json' || raw === 'pretty') return raw;
  return isProd ? 'json' : 'pretty';
}

const SENSITIVE_KEY = /(token|secret|password|passwd|authorization|cookie|api[_-]?key|client_secret|signature)/i;
const MAX_DEPTH = 5;
const MAX_STRING = 2000;

function serializeError(err: unknown, depth = 0): Record<string, unknown> | unknown {
  if (!(err instanceof Error)) return err;
  const out: Record<string, unknown> = { name: err.name, message: err.message };
  if (err.stack) out.stack = err.stack.split('\n').slice(0, 8).join('\n');
  const cause = (err as { cause?: unknown }).cause;
  if (cause !== undefined && depth < 3) out.cause = serializeError(cause, depth + 1);
  return out;
}

/** Làm sạch giá trị trước khi ghi log: ẩn secret, cắt chuỗi dài, chống vòng lặp. */
export function sanitize(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
  if (value == null) return value;
  if (typeof value === 'string') {
    return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…(${value.length} chars)` : value;
  }
  if (typeof value === 'bigint') return value.toString();
  if (typeof value !== 'object') return value;
  if (value instanceof Error) return sanitize(serializeError(value), depth, seen);
  if (value instanceof Date) return value.toISOString();
  if (seen.has(value)) return '[Circular]';
  if (depth >= MAX_DEPTH) return '[Object]';
  seen.add(value);
  if (Array.isArray(value)) {
    const arr = value.slice(0, 50).map((v) => sanitize(v, depth + 1, seen));
    if (value.length > 50) arr.push(`…(+${value.length - 50})`);
    return arr;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SENSITIVE_KEY.test(k) ? '[REDACTED]' : sanitize(v, depth + 1, seen);
  }
  return out;
}

function write(level: LogLevel, msg: string, bindings: LogContext, ctx?: LogContext): void {
  if (LEVEL_RANK[level] < LEVEL_RANK[readLevel()]) return;

  const req = getRequestContext();
  const merged: Record<string, unknown> = { ...bindings, ...(ctx ?? {}) };
  if (req) {
    if (merged.request_id === undefined) merged.request_id = req.requestId;
    if (merged.trace_id === undefined && req.traceId) merged.trace_id = req.traceId;
    if (merged.route === undefined && req.route) merged.route = req.route;
    if (merged.org_id == null && req.orgId) merged.org_id = req.orgId;
  }
  const clean = sanitize(merged) as Record<string, unknown>;

  const sink = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;

  if (readFormat() === 'json') {
    sink(JSON.stringify({ ts: new Date().toISOString(), level, msg, ...clean }));
    return;
  }

  const { org_id, request_id, ...rest } = clean;
  const parts = [new Date().toISOString(), level.toUpperCase().padEnd(5)];
  if (request_id) parts.push(`[req:${String(request_id).slice(0, 8)}]`);
  if (org_id) parts.push(`[org:${String(org_id)}]`);
  parts.push(msg);
  const tail = Object.keys(rest).length ? ` ${JSON.stringify(rest)}` : '';
  sink(parts.join(' ') + tail);
}

function createLogger(bindings: LogContext = {}): Logger {
  const logAtFunction = (fn: string, api: string, err?: unknown, ctx?: LogContext) => {
    if (err === undefined) {
      write('info', fn, bindings, { fn, api, ...ctx });
      return;
    }
    write('error', `${fn} failed`, bindings, { fn, api, err, ...ctx });
  };
  return Object.assign(logAtFunction, {
    debug: (msg: string, ctx?: LogContext) => write('debug', msg, bindings, ctx),
    info: (msg: string, ctx?: LogContext) => write('info', msg, bindings, ctx),
    warn: (msg: string, ctx?: LogContext) => write('warn', msg, bindings, ctx),
    error: (msg: string, ctx?: LogContext) => write('error', msg, bindings, ctx),
    child: (more: LogContext) => createLogger({ ...bindings, ...more }),
  });
}

/** Cấu hình đang dùng — in ra khi khởi động để biết log đang ở mức / định dạng nào. */
export function loggerSettings(): { level: LevelSetting; format: 'json' | 'pretty' } {
  return { level: readLevel(), format: readFormat() };
}

export const logger: Logger = createLogger();
