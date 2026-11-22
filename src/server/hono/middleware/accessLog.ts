import type { MiddlewareHandler } from 'hono';
import { logger } from '../../lib/logger.js';
import type { AppEnv } from '../env.js';

/** Đường dẫn gọi liên tục (healthcheck Docker) — ghi ở mức debug để không làm loãng log. */
const QUIET_PATHS = new Set(['/health']);

/**
 * Mỗi request một dòng log: method, path, status, thời gian. request_id / trace_id / route / org_id do logger tự gắn.
 * Không ghi query string (có thể chứa dữ liệu khách).
 */
export function accessLog(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const startedAt = performance.now();
    await next();
    const status = c.res.status;
    const fields = {
      method: c.req.method,
      path: c.req.path,
      status,
      duration_ms: Math.round(performance.now() - startedAt),
    };
    if (QUIET_PATHS.has(c.req.path)) logger.debug('request', fields);
    else if (status >= 500) logger.error('request', fields);
    else if (status >= 400) logger.warn('request', fields);
    else logger.info('request', fields);
  };
}
