import type { Request } from 'express';

/** Cookie lưu query Haravan app link qua vòng OAuth (cấp quyền). */
export const HARAVAN_OAUTH_RETURN_COOKIE = 'wg_auth_return';

const OAUTH_NOISE_KEYS = new Set([
  'auth_error',
  'code',
  'state',
  'error',
  'error_description',
  'session',
]);

const MAX_RETURN_SEARCH_LEN = 1500;

function appendQueryValue(qs: URLSearchParams, key: string, value: unknown): void {
  if (OAUTH_NOISE_KEYS.has(key)) return;
  if (typeof value === 'string') {
    const t = value.trim();
    if (t) qs.append(key, t);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === 'string' && item.trim()) qs.append(key, item.trim());
    }
  }
}

/** Query từ `/api/auth/install?...` → `?product_id=…&orgid=…` (bỏ param OAuth). */
export function buildOAuthReturnSearchFromQuery(
  query: Request['query'] | Record<string, unknown>,
): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    appendQueryValue(qs, key, value);
  }
  const raw = qs.toString();
  if (!raw || raw.length > MAX_RETURN_SEARCH_LEN) return '';
  return `?${raw}`;
}

export function readOAuthReturnSearchFromRequest(req: Request): string {
  const raw = req.cookies?.[HARAVAN_OAUTH_RETURN_COOKIE];
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const decoded = raw.trim();
  const search = decoded.startsWith('?') ? decoded : `?${decoded}`;
  if (search.length > MAX_RETURN_SEARCH_LEN + 1) return '';
  return search;
}

/** Ghép APP_ORIGIN + query đã lưu (+ param bổ sung như auth_error). */
export function buildPostOAuthRedirectUrl(
  appOrigin: string,
  returnSearch: string | null | undefined,
  extraParams?: Record<string, string>,
): string {
  const origin = (appOrigin || '/').trim() || '/';
  let base: URL;
  try {
    base = new URL(origin);
  } catch {
    const suffix = returnSearch?.trim() || '';
    const extra = extraParams
      ? `${suffix ? '&' : '?'}${new URLSearchParams(extraParams).toString()}`
      : '';
    return `${origin.replace(/\/$/, '')}${suffix}${extra}`;
  }

  if (returnSearch?.trim()) {
    const rs = returnSearch.trim().startsWith('?') ? returnSearch.trim().slice(1) : returnSearch.trim();
    new URLSearchParams(rs).forEach((v, k) => {
      base.searchParams.set(k, v);
    });
  }

  if (extraParams) {
    for (const [k, v] of Object.entries(extraParams)) {
      base.searchParams.set(k, v);
    }
  }

  const path = base.pathname && base.pathname !== '/' ? base.pathname : '';
  return `${base.origin}${path}${base.search}${base.hash}`;
}

export const oauthReturnCookieOptions = {
  httpOnly: true as const,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 10 * 60,
};

export function oauthReturnCookieValue(returnSearch: string): string {
  return returnSearch.startsWith('?') ? returnSearch.slice(1) : returnSearch;
}
