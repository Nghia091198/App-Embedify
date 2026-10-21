import type { NextFunction, Request, Response } from 'express';

/**
 * Body POST callback OAuth từ Haravan (response_mode=form_post).
 * Gộp: đường dẫn callback + đọc raw body + parse urlencoded/JSON + chuẩn hoá key.
 *
 * File này KHÔNG import code runtime nào khác — vite.config.ts import trực tiếp.
 */

/** Redirect URI đã đăng ký trên Haravan Partners — KHÔNG đổi/xoá path cũ. */
export const HARAVAN_OAUTH_CALLBACK_PATH = '/api/haravan/oauth/callback';
export const OAUTH_CALLBACK_PATHS = [HARAVAN_OAUTH_CALLBACK_PATH, '/api/auth/callback'] as const;

export function isOAuthCallbackPath(pathname: string): boolean {
  return (OAUTH_CALLBACK_PATHS as readonly string[]).includes(pathname);
}

const MAX_BODY_BYTES = 512 * 1024;

/** Parse raw body: urlencoded, fallback JSON. */
export function parseOAuthCallbackRawBody(raw: string): Record<string, string> {
  if (raw.length > MAX_BODY_BYTES) throw new Error('OAuth callback raw body too large');
  const trimmed = raw.trim();
  if (!trimmed) return {};

  const body: Record<string, string> = {};
  for (const [k, v] of new URLSearchParams(trimmed)) body[k] = v;
  if (Object.keys(body).length > 0 && !trimmed.startsWith('{')) return body;

  if (trimmed.startsWith('{')) {
    try {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(JSON.parse(trimmed) as Record<string, unknown>)) {
        if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') out[k] = String(v);
      }
      return out;
    } catch {
      return {};
    }
  }
  return body;
}

export interface OAuthCallbackBody {
  code?: string;
  id_token?: string;
  state?: string;
  error?: string;
  error_description?: string;
}

/** Haravan đôi khi gửi key khác casing (`IdToken`, `idtoken`…) — chuẩn hoá. */
export function normalizeOAuthCallbackBody(body: unknown): OAuthCallbackBody {
  if (!body || typeof body !== 'object') return {};
  const lower = new Map<string, string>();
  for (const [k, v] of Object.entries(body as Record<string, unknown>)) {
    if (typeof v === 'string' && v.length > 0) lower.set(k.toLowerCase(), v);
  }
  const pick = (...keys: string[]) => keys.map((k) => lower.get(k)).find(Boolean);
  return {
    code: pick('code'),
    id_token: pick('id_token', 'idtoken'),
    state: pick('state'),
    error: pick('error'),
    error_description: pick('error_description'),
  };
}

/**
 * Middleware đọc raw POST: Content-Type Haravan gửi đôi khi lệch nên `express.urlencoded` không set `req.body`.
 * Nếu req.body đã có (vd. Vite dev pre-plugin) thì bỏ qua.
 */
export function oauthCallbackBodyMiddleware(): (req: Request, res: Response, next: NextFunction) => void {
  return (req, _res, next) => {
    const existing = req.body as unknown;
    if (
      req.method !== 'POST' ||
      (existing && typeof existing === 'object' && Object.keys(existing as object).length > 0)
    ) {
      next();
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    let failed = false;
    req.on('data', (chunk: Buffer) => {
      if (failed) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        failed = true;
        next(new Error('OAuth callback body exceeds size limit'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (failed) return;
      try {
        req.body = parseOAuthCallbackRawBody(Buffer.concat(chunks).toString('utf8'));
        next();
      } catch (e) {
        next(e instanceof Error ? e : new Error(String(e)));
      }
    });
    req.on('error', next);
  };
}
