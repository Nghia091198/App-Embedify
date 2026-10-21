import type { Request, Response } from 'express';
import { haravanTokenRequest } from '../../lib/http/haravanClient.js';
import { logger } from '../../lib/logger.js';
import { consumeOAuthState, restoreWidgetDataIfDeleted, upsertHaravanSession } from '../../db/sessionStore.js';
import { SESSION_COOKIE } from '../authMiddleware.js';
import { parseOAuthFormBody } from '../shared/parseHaravanOAuthFormPost.js';
import { subscribeWebhook } from '../webhook/subscribeApi.js';
import { decodeJwtPayload } from '../../lib/jwtPayload.js';
import { mergeShopInfoEmail } from '../../../shared/lib/shopInfo.js';
import {
  buildPostOAuthRedirectUrl,
  HARAVAN_OAUTH_RETURN_COOKIE,
  readOAuthReturnSearchFromRequest,
} from '../../lib/haravanOAuthReturn.js';
import { parseTrustedAppOrigin } from '../../lib/trustedOrigin.js';
import {
  createScriptTag,
  getHaravanOperatorEmail,
  getShopContactEmail,
  getShopDomain,
  purgeWidgetScriptTags,
} from '../../lib/haravanApi.js';

async function exchangeCode(code: string): Promise<{
  access_token: string;
  refresh_token?: string;
  id_token?: string;
  expires_in: number;
  scope?: string;
} | null> {
  const clientId = process.env.HARAVAN_CLIENT_ID?.trim();
  const clientSecret = process.env.HARAVAN_CLIENT_SECRET?.trim();
  const redirectUri = process.env.HARAVAN_REDIRECT_URI?.trim();
  if (!clientId || !clientSecret || !redirectUri) {
    logger.error('oauth callback: missing HARAVAN_CLIENT_ID/SECRET/REDIRECT_URI');
    return null;
  }
  const form = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
    client_id: clientId,
    client_secret: clientSecret,
  });
  // POST: httpClient chỉ retry khi 429 — authorization code dùng 1 lần, không được gửi lại khi 5xx.
  const res = await haravanTokenRequest<{
    access_token?: unknown;
    refresh_token?: unknown;
    id_token?: unknown;
    expires_in?: unknown;
    scope?: unknown;
  }>(form);
  const data = res.data;
  if (!res.ok || !data?.access_token) {
    logger.error('oauth callback: token exchange failed', {
      status: res.status,
      error: res.error,
      body: res.rawText.slice(0, 300),
    });
    return null;
  }
  return {
    access_token: String(data.access_token),
    refresh_token: data.refresh_token != null ? String(data.refresh_token) : undefined,
    id_token: data.id_token != null ? String(data.id_token) : undefined,
    expires_in: Number(data.expires_in ?? 86400),
    scope: data.scope != null ? String(data.scope) : undefined,
  };
}

function clearOAuthReturnCookie(res: Response): void {
  const secure = process.env.NODE_ENV === 'production';
  res.clearCookie(HARAVAN_OAUTH_RETURN_COOKIE, { path: '/', secure });
}

function oauthRedirect(
  req: Request,
  res: Response,
  appOrigin: string,
  extraParams?: Record<string, string>,
): void {
  const returnSearch = readOAuthReturnSearchFromRequest(req);
  clearOAuthReturnCookie(res);
  res.redirect(buildPostOAuthRedirectUrl(appOrigin, returnSearch, extraParams));
}

export async function callbackHandler(req: Request, res: Response): Promise<void> {
  const appOrigin = process.env.APP_ORIGIN?.trim() || '/';
  const body = parseOAuthFormBody(req.body);

  if (body.error) {
    logger.warn('oauth callback: haravan error', { error: body.error });
    oauthRedirect(req, res, appOrigin, { auth_error: body.error });
    return;
  }

  if (!body.code) {
    logger.warn('oauth callback: missing_params', {
      has_state: Boolean(body.state),
      has_id_token: Boolean(body.id_token),
      body_keys: Object.keys(body as object).join(','),
    });
    oauthRedirect(req, res, appOrigin, { auth_error: 'missing_params' });
    return;
  }
  
  // Haravan install lần đầu không gửi state — bỏ qua verify state
  // Re-authorize thông thường có state → verify như bình thường
  let nonce: string | null = null;
  if (body.state) {
    nonce = await consumeOAuthState(body.state);
    if (!nonce) {
      logger.warn('oauth callback: invalid_state', { state_len: body.state?.length });
      oauthRedirect(req, res, appOrigin, { auth_error: 'invalid_state' });
      return;
    }
  }

  // id_token từ form post (Hybrid Flow) — optional
  const id1 = body.id_token ? decodeJwtPayload(body.id_token) : null;

  // Nếu có id_token trong form post thì verify nonce ngay
  if (nonce && id1 && String(id1.nonce ?? '') !== nonce) {
    logger.warn('oauth callback: nonce_mismatch', {
      expected_len: nonce.length,
      got_nonce: `${String(id1.nonce ?? 'none').slice(0, 8)}...`,
    });
    oauthRedirect(req, res, appOrigin, { auth_error: 'nonce_mismatch' });
    return;
  }

  const tokens = await exchangeCode(body.code);
  if (!tokens) {
    logger.error('oauth callback: token_exchange_failed', {});
    oauthRedirect(req, res, appOrigin, { auth_error: 'token_exchange_failed' });
    return;
  }

  // id_token từ token exchange
  const id2 = tokens.id_token ? decodeJwtPayload(tokens.id_token) : null;

  // Nếu chỉ có id_token từ token exchange thì verify nonce ở đây
  if (nonce && !id1 && id2 && String(id2.nonce ?? '') !== nonce) {
    logger.warn('oauth callback: nonce_mismatch', {
      expected_len: nonce.length,
      got_nonce: `${String(id2.nonce ?? 'none').slice(0, 8)}...`,
    });
    oauthRedirect(req, res, appOrigin, { auth_error: 'nonce_mismatch' });
    return;
  }
  
  const claims = id2 ?? id1;
  if (!claims) {
    logger.error('oauth callback: no id_token from form post or token exchange');
    oauthRedirect(req, res, appOrigin, { auth_error: 'no_id_token' });
    return;
  }

  const sub = String(claims.sub ?? '');
  if (!sub) {
    oauthRedirect(req, res, appOrigin, { auth_error: 'no_sub' });
    return;
  }

  const orgid = claims.orgid != null ? String(claims.orgid) : null;
  const orgname = claims.orgname != null ? String(claims.orgname) : null;
  const email = claims.email != null ? String(claims.email) : null;
  const name = claims.name != null ? String(claims.name) : null;
  const exp = new Date(Date.now() + tokens.expires_in * 1000);
  const [shopDomain, shopContactEmail, operatorEmail] = await Promise.all([
    getShopDomain(tokens.access_token).catch(() => null),
    getShopContactEmail(tokens.access_token).catch(() => null),
    getHaravanOperatorEmail(tokens.access_token, { sub, claimEmail: email }).catch(() => null),
  ]);
  const shopInfo = mergeShopInfoEmail({ orgid, orgname, shop_domain: shopDomain }, operatorEmail);

  try {
    const sessionId = await upsertHaravanSession({
      user_sub: sub,
      user_email: email,
      user_name: name,
      orgid,
      orgname,
      access_token: tokens.access_token,
      id_token: tokens.id_token ?? body.id_token ?? null,
      refresh_token: tokens.refresh_token,
      token_expires_at: exp,
      scope: tokens.scope,
      shop_info: shopInfo,
    });

    if (orgid) {
      void restoreWidgetDataIfDeleted(orgid).catch((err: unknown) => {
        logger.warn('oauth callback: restore widget data failed', { org_id: orgid, err });
      });
    }

    const secure = process.env.NODE_ENV === 'production';
    res.cookie(SESSION_COOKIE, sessionId, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
    void subscribeWebhook(tokens.access_token).then((ok) => {
      if (!ok) {
        logger.warn(
          'oauth callback: webhook subscribe failed — kiểm tra Partners: Callback URL /hook, Verify Token, bật event app/uninstalled, scope wh_api',
          { org_id: orgid },
        );
      }
    });

    // Không log session_id / access_token: đó là credential đăng nhập.
    logger.info('oauth success', {
      org_id: orgid,
      orgname: orgname ?? undefined,
      shop_domain: shopInfo.shop_domain ?? undefined,
      operator_email: shopInfo.email ?? undefined,
      shop_contact_email: shopContactEmail ?? undefined,
      user_name: name ?? undefined,
      user_email_claim: email ?? undefined,
    });

    /**
     * Tự động cài ScriptTag (URL cố định) ngay sau OAuth — merchant không cần vào
     * Thiết lập → Cài lại snippet. Fire-and-forget, không block redirect.
     */
    void (async () => {
      try {
        const root = parseTrustedAppOrigin(process.env.APP_ORIGIN);
        if (!root) {
          logger.warn('oauth callback: skip auto script tag, invalid APP_ORIGIN', {});
          return;
        }
        await purgeWidgetScriptTags(tokens.access_token, root).catch(() => 0);
        await createScriptTag(tokens.access_token, `${root}/widget-snippet.js`);
      } catch (err) {
        logger.warn('oauth callback: auto ScriptTag install failed', { org_id: orgid, err });
      }
    })();

    oauthRedirect(req, res, appOrigin);
  } catch (err) {
    logger.error('oauth callback: session_save_failed', { org_id: orgid, err });
    oauthRedirect(req, res, appOrigin, { auth_error: 'session_save_failed' });
  }
}