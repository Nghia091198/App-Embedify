import type { Context, ErrorHandler, NotFoundHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { API_ERROR_STATUS, ApiErrorCode } from '../../shared/constants/apiErrors.js';
import { logger } from '../lib/logger.js';
import { getRequestContext } from '../lib/requestContext.js';
import type { AppEnv } from './env.js';

/**
 * Body lỗi chuẩn `{ error, request_id, ...extra }` — status gắn sẵn theo mã.
 * `request_id` (từ request context — cùng nguồn với logger) để merchant / hỗ trợ đối chiếu đúng dòng log.
 */
export function jsonError(c: Context, code: ApiErrorCode, extra?: Record<string, unknown>) {
  return c.json(
    { error: code, request_id: getRequestContext()?.requestId ?? null, ...extra },
    API_ERROR_STATUS[code] as ContentfulStatusCode,
  );
}

/** Lỗi không bắt ở handler: MỘT nơi ghi log kèm stack (request_id / trace_id / route do logger tự gắn). */
export const onAppError: ErrorHandler<AppEnv> = (err, c) => {
  if (err instanceof HTTPException) {
    logger.warn('http exception', { status: err.status, message: err.message });
    return err.getResponse();
  }
  logger.error('unhandled error', { method: c.req.method, path: c.req.path, err });
  return jsonError(c, ApiErrorCode.InternalError);
};

export const onNotFound: NotFoundHandler<AppEnv> = (c) => jsonError(c, ApiErrorCode.NotFound);
