import crypto from 'node:crypto';
import type { Express, Request, Response } from 'express';
import { consumeOAuthState, saveOAuthState, upsertHaravanSession } from '../../db/sessionStore.js';
import { getShopDomain } from '../services/shop.js';
import {
  buildOAuthReturnSearchFromQuery,
  buildPostOAuthRedirectUrl,
  HARAVAN_OAUTH_RETURN_COOKIE,
  oauthReturnCookieOptions,
  oauthReturnCookieValue,
  readOAuthReturnSearchFromRequest,
} from './returnUrl.js';
import { logger } from '../../lib/logger.js';
import { sendError } from '../../lib/http/sendError.js';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { ApiRoute } from '../../../shared/constants/apiRoutes.js';
import { OAUTH_ERROR_PARAM, OAuthErrorCode } from '../../../shared/constants/oauthErrors.js';
import { emailFromShopInfo, operatorEmailOf } from '../../../shared/lib/shopInfo.js';
import { normalizeOAuthCallbackBody, OAUTH_CALLBACK_PATHS, oauthCallbackBodyMiddleware } from './callbackBody.js';
import { getHaravanAuthConfig, missingHaravanEnv, OAUTH_STATE_TTL_MS } from './config.js';
import { buildAuthorizeUrl, exchangeCode, resolveIdentity } from './oauth.js';
import { trackShopActivity, trackShopInstall } from '../../opsHub/events.js';
import { collectShopInfo, runPostInstallTasks } from './postInstall.js';
import { clearSessionCookie, loadHaravanSession, setSessionCookie } from './session.js';
import type { HaravanRequest } from '../types/index.js';

/**
 * Endpoint cài app / đăng nhập Haravan:
 *   GET  /api/auth/install  (+ /api/auth/login — có thể là App URL trên Partners)  → chuyển sang Haravan
 *   POST <callback>         (2 path đã đăng ký làm Redirect URI)                     → tạo session
 *   GET  /api/auth/me                                                               → thông tin merchant
 *   POST /api/auth/logout
 */
export function registerAuthRoutes(app: Express): void {
  for (const p of [ApiRoute.AuthInstall, ApiRoute.AuthLogin]) {
    app.get(p, (req, res) => void installHandler(req, res));
  }
  const callbackBody = oauthCallbackBodyMiddleware();
  for (const p of OAUTH_CALLBACK_PATHS) {
    app.post(p, callbackBody, (req, res) => void callbackHandler(req, res));
  }
  app.get(ApiRoute.AuthMe, loadHaravanSession, (req, res) => void meHandler(req as HaravanRequest, res));
  app.post(ApiRoute.AuthLogout, (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });
}

// ─── 1. Bắt đầu cài / đăng nhập ─────────────────────────────
export async function installHandler(req: Request, res: Response): Promise<void> {
  const cfg = getHaravanAuthConfig();
  const missing = missingHaravanEnv(cfg, ['clientId', 'redirectUri']);
  if (missing.length) {
    res.status(500).type('text/plain').send(`Missing ${missing.join(', ')}`);
    return;
  }
  try {
    const state = crypto.randomBytes(16).toString('hex');
    const nonce = crypto.randomBytes(16).toString('hex');
    await saveOAuthState(state, nonce, new Date(Date.now() + OAUTH_STATE_TTL_MS));

    // Mở app từ link sản phẩm/bài viết trong admin Haravan → nhớ để quay lại đúng chỗ sau OAuth.
    const returnSearch = buildOAuthReturnSearchFromQuery(req.query);
    if (returnSearch) {
      res.cookie(HARAVAN_OAUTH_RETURN_COOKIE, oauthReturnCookieValue(returnSearch), {
        ...oauthReturnCookieOptions,
        secure: cfg.secureCookies,
      });
    }

    const orgId = typeof req.query.orgid === 'string' ? req.query.orgid : undefined;
    res.redirect(buildAuthorizeUrl({ state, nonce, orgId }));
  } catch (err) {
    logger.error('oauth install failed', { err });
    res.status(500).type('text/plain').send('oauth_state_error');
  }
}

// ─── 2. Haravan gọi về sau khi merchant đồng ý ──────────────
/** `authError`: mã của app (OAuthErrorCode) hoặc mã chuẩn OAuth Haravan gửi về (vd. access_denied) — chuyển nguyên. */
function finishRedirect(req: Request, res: Response, authError?: OAuthErrorCode | string): void {
  const cfg = getHaravanAuthConfig();
  const returnSearch = readOAuthReturnSearchFromRequest(req);
  res.clearCookie(HARAVAN_OAUTH_RETURN_COOKIE, { path: '/', secure: cfg.secureCookies });
  res.redirect(
    buildPostOAuthRedirectUrl(cfg.appOrigin, returnSearch, authError ? { [OAUTH_ERROR_PARAM]: authError } : undefined),
  );
}

export async function callbackHandler(req: Request, res: Response): Promise<void> {
  const body = normalizeOAuthCallbackBody(req.body);
  try {
    if (body.error) {
      logger.warn('oauth callback: haravan error', { error: body.error });
      return finishRedirect(req, res, body.error);
    }
    if (!body.code) {
      logger.warn('oauth callback: missing_params', { has_state: Boolean(body.state) });
      return finishRedirect(req, res, OAuthErrorCode.MissingParams);
    }

    // Haravan không gửi state ở lần cài đầu tiên (từ App Store) → chỉ verify khi có.
    let nonce: string | null = null;
    if (body.state) {
      nonce = await consumeOAuthState(body.state);
      if (!nonce) {
        logger.warn('oauth callback: invalid_state', { state_len: body.state.length });
        return finishRedirect(req, res, OAuthErrorCode.InvalidState);
      }
    }

    const tokens = await exchangeCode(body.code);
    if (!tokens) return finishRedirect(req, res, OAuthErrorCode.TokenExchangeFailed);

    const who = await resolveIdentity({ tokens, formIdToken: body.id_token, expectedNonce: nonce });
    if (!who.ok) {
      logger.warn(`oauth callback: ${who.error}`, {});
      return finishRedirect(req, res, who.error);
    }
    const identity = who.identity;

    const { shopInfo, shopContactEmail } = await collectShopInfo(tokens.access_token, identity);
    let sessionId: string;
    try {
      sessionId = await upsertHaravanSession({
        user_sub: identity.sub,
        user_email: identity.email,
        user_name: identity.name,
        orgid: identity.orgid,
        orgname: identity.orgname,
        access_token: tokens.access_token,
        id_token: tokens.id_token ?? null,
        refresh_token: tokens.refresh_token,
        token_expires_at: new Date(Date.now() + tokens.expires_in * 1000),
        scope: tokens.scope,
        shop_info: shopInfo,
      });
    } catch (err) {
      logger.error('oauth callback: session_save_failed', { org_id: identity.orgid, err });
      return finishRedirect(req, res, OAuthErrorCode.SessionSaveFailed);
    }

    setSessionCookie(res, sessionId);
    runPostInstallTasks(tokens.access_token, identity.orgid);
    if (identity.orgid) {
      void trackShopInstall(identity.orgid, {
        shopName: identity.orgname ?? null,
        shopDomain: shopDomainFromSession(shopInfo),
        ownerEmail: operatorEmailOf(identity.email, shopInfo),
      });
    }

    // Không log session_id / token: đó là credential.
    logger.info('oauth success', {
      org_id: identity.orgid,
      orgname: identity.orgname ?? undefined,
      shop_domain: shopInfo.shop_domain ?? undefined,
      operator_email: shopInfo.email ?? undefined,
      shop_contact_email: shopContactEmail ?? undefined,
      user_email_claim: identity.email ?? undefined,
    });
    finishRedirect(req, res);
  } catch (err) {
    logger.error('oauth callback: unexpected error', { err });
    if (!res.headersSent) finishRedirect(req, res, OAuthErrorCode.CallbackFailed);
  }
}

// ─── 3. Thông tin merchant cho admin SPA ────────────────────
function shopDomainFromSession(shopInfo: unknown): string | null {
  if (!shopInfo || typeof shopInfo !== 'object' || Array.isArray(shopInfo)) return null;
  const raw = (shopInfo as Record<string, unknown>).shop_domain;
  if (typeof raw !== 'string' || !raw.trim()) return null;
  return raw.trim().replace(/^https?:\/\//i, '').replace(/\/$/, '') || null;
}

async function meHandler(req: HaravanRequest, res: Response): Promise<void> {
  const s = req.haravanSession;
  if (!s) {
    sendError(res, ApiErrorCode.Unauthorized);
    return;
  }
  if (s.orgid) void trackShopActivity(String(s.orgid));
  // shop_domain đã lưu lúc OAuth → không gọi Haravan mỗi lần mở admin; chỉ gọi khi session thiếu.
  const shopDomain = shopDomainFromSession(s.shop_info) ?? (await getShopDomain(s.access_token).catch(() => null));
  res.json({
    user_sub: s.user_sub,
    email: s.user_email,
    login_email: operatorEmailOf(s.user_email, s.shop_info),
    name: s.user_name,
    orgid: s.orgid,
    orgname: s.orgname,
    shop_domain: shopDomain,
    shop_email: emailFromShopInfo(s.shop_info),
    operator_email: emailFromShopInfo(s.shop_info),
  });
}
