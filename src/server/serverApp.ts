import fs from 'node:fs';
import path from 'node:path';
import express, { type Express, type RequestHandler } from 'express';
import { isOAuthCallbackPath } from './haravan/auth/callbackBody.js';
import { sendError } from './lib/http/sendError.js';
import { ApiErrorCode } from '../shared/constants/apiErrors.js';

/**
 * App HTTP production: phục vụ SPA admin (dist/) + API Express (/api, /hook) trong CÙNG 1 process Node.
 * Thay cho `vite preview` + middleware trong vite.config.ts.
 *
 * Thứ tự middleware giữ nguyên hành vi cũ:
 *   1. GET <oauth callback>  → index.html (SPA đọc query), KHÔNG vào Express auth
 *   2. /api/*, /hook*         → backend (createHaravanApp)
 *   3. file tĩnh dist/        → widget-snippet.js / widget-frame.html cache 5 phút, /assets/* cache 1 năm (có hash)
 *   4. route còn lại (GET)    → index.html (SPA fallback);  /api không khớp → 404 JSON
 */
export interface ServerAppOptions {
  distDir: string;
  /** Express app xử lý /api + /hook (inject để test). */
  backend: RequestHandler | Express;
}

const isBackendPath = (p: string) => p.startsWith('/api/') || p === '/api' || p.startsWith('/hook');
const WIDGET_PUBLIC_FILES = new Set(['/widget-snippet.js', '/widget-frame.html']);

export function createServerApp({ distDir, backend }: ServerAppOptions): Express {
  const indexHtml = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexHtml)) {
    throw new Error(`Không thấy ${indexHtml} — chạy \`npm run build\` trước.`);
  }

  const app = express();
  app.disable('x-powered-by');

  app.get('/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, uptime_s: Math.round(process.uptime()) });
  });

  app.use((req, res, next) => {
    if (req.method === 'GET' && isOAuthCallbackPath(req.path)) {
      res.setHeader('Cache-Control', 'no-store');
      res.sendFile(indexHtml);
      return;
    }
    next();
  });

  app.use((req, res, next) => {
    if (!isBackendPath(req.path)) return next();
    (backend as RequestHandler)(req, res, next);
  });

  app.use(
    express.static(distDir, {
      index: false,
      setHeaders(res, filePath) {
        const urlPath = '/' + path.relative(distDir, filePath).split(path.sep).join('/');
        if (WIDGET_PUBLIC_FILES.has(urlPath)) {
          res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=60');
        } else if (urlPath.startsWith('/assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }),
  );

  app.use((req, res) => {
    if (isBackendPath(req.path)) {
      sendError(res, ApiErrorCode.NotFound);
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexHtml);
  });

  return app;
}
