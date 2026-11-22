import { getRequestListener } from '@hono/node-server';
import type { RequestHandler } from 'express';
import type { Hono } from 'hono';
import type { AppEnv } from './env.js';
import { REQUEST_ID_HEADER } from './middleware/requestTrace.js';

/**
 * TẠM THỜI — trong lúc chuyển Express → Hono: Express chuyển nguyên request của các route đã chuyển sang Hono.
 * Gỡ cùng Express khi mọi nhóm route đã sang Hono.
 * Route dùng cầu nối KHÔNG được qua express.json() (Hono cần đọc body gốc).
 */
export function honoBridge(app: Hono<AppEnv>): RequestHandler {
  const listener = getRequestListener(app.fetch);
  return (req, res) => {
    const expressRequestId = res.getHeader(REQUEST_ID_HEADER);
    if (typeof expressRequestId === 'string') req.headers[REQUEST_ID_HEADER] = expressRequestId;
    void listener(req, res);
  };
}
