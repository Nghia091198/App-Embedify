import type { Context, MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { ORG_CONTEXT_HEADER } from '../../../shared/constants/orgSession.js';
import { isOrgContextMismatch } from '../../haravan/auth/orgContext.js';
import { getHaravanSessionById, type HaravanSessionRow } from '../../db/sessionStore.js';
import { SESSION_COOKIE } from '../../haravan/auth/config.js';
import { refreshIfExpiring } from '../../haravan/auth/session.js';
import { logger } from '../../lib/logger.js';
import { setRequestOrgId } from '../../lib/requestContext.js';
import type { AppEnv } from '../env.js';
import { jsonError } from '../errors.js';

export interface ShopContext {
  orgId: string;
  token: string;
  session: HaravanSessionRow;
}

export function requireSession(): MiddlewareHandler<AppEnv> {
  return async function loadHaravanSessionForHono(c, next) {
    const sid = getCookie(c, SESSION_COOKIE);
    if (!sid) return jsonError(c, ApiErrorCode.Unauthorized);

    let row: HaravanSessionRow | null;
    try {
      row = await getHaravanSessionById(sid);
    } catch (err) {
      logger.error('load session failed', { err });
      return jsonError(c, ApiErrorCode.SessionError);
    }
    if (!row) return jsonError(c, ApiErrorCode.Unauthorized);
    const expectedOrg = c.req.header(ORG_CONTEXT_HEADER);
    if (isOrgContextMismatch(expectedOrg, row.orgid)) {
      logger.warn('session org mismatch', { org_id: row.orgid, expected_org: expectedOrg });
      return jsonError(c, ApiErrorCode.OrgMismatch);
    }

    const loaded = row;
    const session = await refreshIfExpiring(loaded).catch((err: unknown) => {
      logger.warn('token refresh failed — dùng token hiện tại', { org_id: loaded.orgid, err });
      return loaded;
    });
    c.set('session', session);
    setRequestOrgId(loaded.orgid != null ? String(loaded.orgid) : null);
    await next();
  };
}

export function getShopSession(c: Context<AppEnv>): ShopContext | null {
  const session = c.get('session');
  const orgId = session?.orgid;
  const token = session?.access_token;
  if (!session || !orgId || !token) return null;
  return { orgId: String(orgId), token, session };
}
