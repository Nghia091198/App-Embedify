import { HARAVAN_HOST, haravanRequest } from '../api/transport.js';
import { decodeJwtPayload } from './jwt.js';
import { logger } from '../../lib/logger.js';
import { OAuthErrorCode } from '../../../shared/constants/oauthErrors.js';
import type { IdentityResult, RawTokenResponse, TokenSet } from '../types/index.js';
import { getHaravanAuthConfig, HARAVAN_AUTHORIZE_URL, HARAVAN_SCOPES } from './config.js';

/**
 * 3 thao tác OAuth lõi với accounts.haravan.com:
 *   buildAuthorizeUrl()  → URL chuyển merchant sang trang cấp quyền
 *   exchangeCode()       → đổi authorization code lấy token
 *   refreshTokens()      → làm mới access token
 * + resolveIdentity()    → xác định merchant là ai, CHỈ từ nguồn server-to-server.
 */

const TOKEN_REQUEST_TIMEOUT_MS = 10_000;
const USERINFO_TIMEOUT_MS = 8_000;

/** /connect/userinfo — thông tin người cấp quyền, gọi bằng access token (server-to-server). */
export function fetchUserInfo<T>(accessToken: string) {
  return haravanRequest<T>(HARAVAN_HOST.Accounts, '/connect/userinfo', {
    accessToken,
    timeoutMs: USERINFO_TIMEOUT_MS,
  });
}

export function buildAuthorizeUrl(input: { state: string; nonce: string; orgId?: string }): string {
  const { clientId, redirectUri } = getHaravanAuthConfig();
  const u = new URL(HARAVAN_AUTHORIZE_URL);
  u.searchParams.set('client_id', clientId);
  u.searchParams.set('redirect_uri', redirectUri);
  u.searchParams.set('response_mode', 'form_post');
  u.searchParams.set('response_type', 'code id_token');
  u.searchParams.set('scope', HARAVAN_SCOPES);
  u.searchParams.set('state', input.state);
  u.searchParams.set('nonce', input.nonce);
  if (input.orgId) u.searchParams.set('orgid', input.orgId);
  return u.toString();
}

/** Gọi /connect/token. POST chỉ retry khi 429 — code / refresh_token dùng một lần, không gửi lại khi 5xx. */
async function requestTokens(grant: Record<string, string>, purpose: string): Promise<TokenSet | null> {
  const { clientId, clientSecret } = getHaravanAuthConfig();
  if (!clientId || !clientSecret) {
    logger.error(`${purpose}: thiếu HARAVAN_CLIENT_ID / HARAVAN_CLIENT_SECRET`);
    return null;
  }
  const res = await haravanRequest<RawTokenResponse>(HARAVAN_HOST.Accounts, '/connect/token', {
    method: 'POST',
    form: new URLSearchParams({ ...grant, client_id: clientId, client_secret: clientSecret }),
    timeoutMs: TOKEN_REQUEST_TIMEOUT_MS,
  });
  const d = res.data;
  if (!res.ok || !d?.access_token) {
    logger.warn(`${purpose} failed`, { status: res.status, error: res.error, body: res.rawText.slice(0, 300) });
    return null;
  }
  return {
    access_token: String(d.access_token),
    refresh_token: d.refresh_token != null ? String(d.refresh_token) : undefined,
    id_token: d.id_token != null ? String(d.id_token) : undefined,
    expires_in: Number(d.expires_in ?? 86400),
    scope: d.scope != null ? String(d.scope) : undefined,
  };
}

export function exchangeCode(code: string): Promise<TokenSet | null> {
  const { redirectUri } = getHaravanAuthConfig();
  return requestTokens({ grant_type: 'authorization_code', code, redirect_uri: redirectUri }, 'token exchange');
}

export function refreshTokens(refreshToken: string): Promise<TokenSet | null> {
  return requestTokens({ grant_type: 'refresh_token', refresh_token: refreshToken }, 'token refresh');
}

const str = (v: unknown): string | null => (v == null || v === '' ? null : String(v));

/**
 * Xác định merchant sau khi đổi code.
 *
 * BẢO MẬT: danh tính (sub, orgid) CHỈ lấy từ nguồn server-to-server có client_secret:
 *   1. id_token trong response /connect/token, hoặc
 *   2. /connect/userinfo gọi bằng access_token vừa nhận.
 * `id_token` trong form POST do TRÌNH DUYỆT gửi lên (chữ ký không được kiểm) → chỉ dùng đối chiếu nonce/sub,
 * KHÔNG BAO GIỜ làm nguồn orgid — nếu không, kẻ xấu có thể giả orgid của shop khác.
 */
export async function resolveIdentity(input: {
  tokens: TokenSet;
  formIdToken?: string;
  expectedNonce: string | null;
}): Promise<IdentityResult> {
  const fromForm = input.formIdToken ? decodeJwtPayload(input.formIdToken) : null;
  const fromToken = input.tokens.id_token ? decodeJwtPayload(input.tokens.id_token) : null;

  // Nonce: đối chiếu trên id_token có sẵn (ưu tiên bản form như luồng hybrid), giữ đúng hành vi cũ.
  if (input.expectedNonce) {
    const nonceSource = fromForm ?? fromToken;
    if (nonceSource && String(nonceSource.nonce ?? '') !== input.expectedNonce) {
      return { ok: false, error: OAuthErrorCode.NonceMismatch };
    }
  }

  let claims: Record<string, unknown> | null = fromToken;
  if (!claims) {
    const ui = await fetchUserInfo<Record<string, unknown>>(input.tokens.access_token);
    claims = ui.ok ? ui.data : null;
  }
  if (!claims) return { ok: false, error: OAuthErrorCode.NoIdToken };

  const sub = str(claims.sub);
  if (!sub) return { ok: false, error: OAuthErrorCode.NoSub };

  if (fromForm?.sub != null && String(fromForm.sub) !== sub) {
    logger.warn('oauth: sub trong form id_token khác sub từ Haravan — từ chối', {});
    return { ok: false, error: OAuthErrorCode.IdentityMismatch };
  }

  return {
    ok: true,
    identity: {
      sub,
      orgid: str(claims.orgid),
      orgname: str(claims.orgname),
      email: str(claims.email),
      name: str(claims.name),
    },
  };
}
