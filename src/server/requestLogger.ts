import type { NextFunction, Request, Response } from 'express';
import { logger, type LogContext } from './lib/logger.js';
import { resolveRequestId, runWithRequestContext } from './lib/requestContext.js';
import { sendError } from './lib/http/sendError.js';
import { ApiErrorCode } from '../shared/constants/apiErrors.js';

type SessionLike = { haravanSession?: { orgid?: string | null } | null };

/** Bỏ qua log cho các route ồn ào (asset tĩnh, health check). */
const SKIP = [/^\/assets\//, /\.(js|css|map|png|jpe?g|svg|ico|woff2?)$/i, /^\/health$/];

/** Không gọi logger.child() lúc import để tương thích với các test đang mock logger. */
const log = {
  info: (msg: string, ctx?: LogContext) => logger.info(msg, { module: 'request', ...ctx }),
  warn: (msg: string, ctx?: LogContext) => logger.warn(msg, { module: 'request', ...ctx }),
  error: (msg: string, ctx?: LogContext) => logger.error(msg, { module: 'request', ...ctx }),
};

/**
 * - Gán `x-request-id` (dùng lại header từ proxy nếu có) và trả về trong response header
 * - Mở RequestContext để mọi log / API call trong request tự có request_id + org_id
 * - Log 1 dòng khi response kết thúc (hoặc khi client đóng kết nối giữa chừng)
 */
export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const requestId = resolveRequestId(req.headers['x-request-id']);
  res.setHeader('x-request-id', requestId);
  const start = process.hrtime.bigint();
  const queryOrg = typeof req.query?.org_id === 'string' ? req.query.org_id : null;
  const ctx = { requestId, method: req.method, route: req.path, orgId: queryOrg };

  let logged = false;
  const done = (aborted: boolean) => {
    if (logged) return;
    logged = true;
    if (SKIP.some((re) => re.test(req.path))) return;
    const ms = Number((process.hrtime.bigint() - start) / 1_000_000n);
    const status = res.statusCode;
    const orgId = (req as Request & SessionLike).haravanSession?.orgid ?? ctx.orgId ?? null;
    const fields = { request_id: requestId, org_id: orgId, method: req.method, route: req.path, status, ms };
    const line = `${req.method} ${req.path} ${aborted ? 'ABORTED' : status} ${ms}ms`;
    if (aborted) log.warn(line, { ...fields, aborted: true });
    else if (status >= 500) log.error(line, fields);
    else if (status >= 400) log.warn(line, fields);
    else log.info(line, fields);
  };

  res.on('finish', () => done(false));
  res.on('close', () => {
    if (!res.writableFinished) done(true);
  });

  runWithRequestContext(ctx, () => next());
}

/**
 * Express error handler cuối chuỗi middleware — log đầy đủ stack + request_id
 * và trả lỗi chung cho client (không lộ stack ra ngoài).
 */
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  log.error('unhandled route error', { route: req.path, method: req.method, err });
  if (res.headersSent) return;
  sendError(res, ApiErrorCode.InternalError, { request_id: res.getHeader('x-request-id') ?? null });
}
