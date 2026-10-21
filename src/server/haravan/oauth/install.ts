import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { saveOAuthState } from '../../db/sessionStore.js';
import {
  buildOAuthReturnSearchFromQuery,
  HARAVAN_OAUTH_RETURN_COOKIE,
  oauthReturnCookieOptions,
  oauthReturnCookieValue,
} from '../../lib/haravanOAuthReturn.js';

export const HARAVAN_SCOPES =
  'openid profile address email phone org userinfo grant_service web.write_contents web.read_contents com.write_products com.read_products com.read_shop web.write_script_tags web.read_script_tags wh_api';

export async function installHandler(req: Request, res: Response): Promise<void> {
  try {
    const state = crypto.randomBytes(16).toString('hex');
    const nonce = crypto.randomBytes(16).toString('hex');
    await saveOAuthState(state, nonce, new Date(Date.now() + 10 * 60_000));
    const redirectUri = process.env.HARAVAN_REDIRECT_URI?.trim();
    const clientId = process.env.HARAVAN_CLIENT_ID?.trim();
    if (!redirectUri || !clientId) {
      res.status(500).type('text/plain').send('Missing HARAVAN_CLIENT_ID or HARAVAN_REDIRECT_URI');
      return;
    }
    const u = new URL('https://accounts.haravan.com/connect/authorize');
    u.searchParams.set('client_id', clientId);
    u.searchParams.set('redirect_uri', redirectUri);
    u.searchParams.set('response_mode', 'form_post');
    u.searchParams.set('response_type', 'code id_token');
    u.searchParams.set('scope', HARAVAN_SCOPES);
    u.searchParams.set('state', state);
    u.searchParams.set('nonce', nonce);
    if (typeof req.query.orgid === 'string') u.searchParams.set('orgid', req.query.orgid);

    const returnSearch = buildOAuthReturnSearchFromQuery(req.query);
    if (returnSearch) {
      const secure = process.env.NODE_ENV === 'production';
      res.cookie(HARAVAN_OAUTH_RETURN_COOKIE, oauthReturnCookieValue(returnSearch), {
        ...oauthReturnCookieOptions,
        secure,
      });
    }

    res.redirect(u.toString());
  } catch {
    res.status(500).type('text/plain').send('oauth_state_error');
  }
}
