import type { Request } from 'express';
import type { OAuthErrorCode } from '../../../shared/constants/oauthErrors.js';
import type { HaravanSessionRow } from '../../db/sessionStore.js';

export type HaravanAuthRequiredKey = 'clientId' | 'clientSecret' | 'redirectUri';

export interface HaravanAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  /** Nơi redirect về sau OAuth; mặc định '/'. */
  appOrigin: string;
  /** Cookie `Secure` khi chạy production (HTTPS). */
  secureCookies: boolean;
}

/** Response thô của /connect/token — mọi field có thể thiếu hoặc sai kiểu. */
export interface RawTokenResponse {
  access_token?: unknown;
  refresh_token?: unknown;
  id_token?: unknown;
  expires_in?: unknown;
  scope?: unknown;
}

export interface TokenSet {
  access_token: string;
  refresh_token?: string;
  id_token?: string;
  expires_in: number;
  scope?: string;
}

export interface MerchantIdentity {
  sub: string;
  orgid: string | null;
  orgname: string | null;
  email: string | null;
  name: string | null;
}

export type IdentityResult = { ok: true; identity: MerchantIdentity } | { ok: false; error: OAuthErrorCode };

export interface OAuthCallbackBody {
  code?: string;
  id_token?: string;
  state?: string;
  error?: string;
  error_description?: string;
}

export interface HaravanRequest extends Request {
  haravanSession?: HaravanSessionRow;
}
