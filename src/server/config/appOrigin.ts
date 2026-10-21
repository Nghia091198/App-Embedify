import type { Request } from 'express';

export function parseTrustedAppOrigin(raw: string | undefined | null): string | null {
  const value = String(raw ?? '').trim();
  if (!value) return null;

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') return null;
  if (!parsed.hostname) return null;
  if (parsed.username || parsed.password) return null;

  return parsed.origin;
}

/** URL public lấy từ request — đọc `x-forwarded-*` vì production chạy sau proxy HTTPS (req.protocol sẽ là http). */
function inferOriginFromRequest(req: Request): string {
  const host = req.get('x-forwarded-host')?.split(',')[0]?.trim() || req.get('host') || '';
  if (!host) return '';
  const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const proto =
    forwardedProto === 'http' || forwardedProto === 'https' ? forwardedProto : req.protocol === 'https' ? 'https' : 'http';
  return `${proto}://${host}`;
}

export type AppOriginSource = 'env' | 'request' | 'none';

export interface ResolvedAppOrigin {
  /** Không có dấu `/` cuối. Rỗng khi không xác định được. */
  origin: string;
  source: AppOriginSource;
}

/**
 * Origin của app để nhúng vào shop (iframe widget-frame.html, ScriptTag widget-snippet.js):
 * ưu tiên `APP_ORIGIN`, chưa set thì suy từ request.
 */
export function resolveAppOrigin(req: Request): ResolvedAppOrigin {
  const fromEnv = process.env.APP_ORIGIN?.trim() ?? '';
  if (fromEnv) return { origin: fromEnv.replace(/\/$/, ''), source: 'env' };
  const inferred = inferOriginFromRequest(req);
  if (inferred) return { origin: inferred, source: 'request' };
  return { origin: '', source: 'none' };
}
