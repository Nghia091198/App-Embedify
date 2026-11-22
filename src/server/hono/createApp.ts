import { Hono } from 'hono';
import type { AppEnv } from './env.js';
import { onAppError, onNotFound } from './errors.js';
import { accessLog } from './middleware/accessLog.js';
import { requestTrace } from './middleware/requestTrace.js';

/** App Hono có sẵn truy vết (request_id, traceparent), log truy cập và xử lý lỗi tập trung. */
export function createHonoApp(): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  app.use('*', requestTrace());
  app.use('*', accessLog());
  app.onError(onAppError);
  app.notFound(onNotFound);
  return app;
}
