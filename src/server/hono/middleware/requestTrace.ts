import type { MiddlewareHandler } from 'hono';
import { routePath } from 'hono/route';
import { resolveRequestId, runWithRequestContext } from '../../lib/requestContext.js';
import { formatTraceparent, startSpan } from '../../lib/tracing.js';
import type { AppEnv } from '../env.js';

export const REQUEST_ID_HEADER = 'x-request-id';
export const TRACEPARENT_HEADER = 'traceparent';

/**
 * Mở ngữ cảnh truy vết cho request: request_id (nhận từ proxy nếu hợp lệ) + W3C trace.
 * Toàn bộ phần sau chạy TRONG ngữ cảnh này → mọi log (kể cả Omni client, httpClient) tự gắn request_id, trace_id, route.
 * Trả `x-request-id` + `traceparent` về client để đối chiếu khi có sự cố.
 */
export function requestTrace(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const requestId = resolveRequestId(c.req.header(REQUEST_ID_HEADER));
    const span = startSpan(c.req.header(TRACEPARENT_HEADER));
    c.set('requestId', requestId);
    c.set('traceId', span.traceId);
    c.header(REQUEST_ID_HEADER, requestId);
    c.header(TRACEPARENT_HEADER, formatTraceparent(span));

    await runWithRequestContext(
      { requestId, traceId: span.traceId, method: c.req.method, route: routePath(c, -1) },
      () => next(),
    );
  };
}
