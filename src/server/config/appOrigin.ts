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

export interface RequestOriginInput {
  host?: string;
  forwardedHost?: string;
  forwardedProto?: string;
  protocol: 'http' | 'https';
}

/** URL public lấy từ request — đọc `x-forwarded-*` vì production chạy sau proxy HTTPS (protocol của kết nối sẽ là http). */
function inferOriginFromRequest({ host, forwardedHost, forwardedProto, protocol }: RequestOriginInput): string {
  const resolvedHost = forwardedHost?.split(',')[0]?.trim() || host || '';
  if (!resolvedHost) return '';
  const proto = forwardedProto?.split(',')[0]?.trim();
  return `${proto === 'http' || proto === 'https' ? proto : protocol}://${resolvedHost}`;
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
export function resolveAppOriginFrom(input: RequestOriginInput): ResolvedAppOrigin {
  const fromEnv = process.env.APP_ORIGIN?.trim() ?? '';
  if (fromEnv) return { origin: fromEnv.replace(/\/$/, ''), source: 'env' };
  const inferred = inferOriginFromRequest(input);
  if (inferred) return { origin: inferred, source: 'request' };
  return { origin: '', source: 'none' };
}

export function resolveAppOrigin(req: Request): ResolvedAppOrigin {
  return resolveAppOriginFrom({
    host: req.get('host'),
    forwardedHost: req.get('x-forwarded-host'),
    forwardedProto: req.get('x-forwarded-proto'),
    protocol: req.protocol === 'https' ? 'https' : 'http',
  });
}
