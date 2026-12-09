import type { NextFunction, Response } from 'express';
import { getHaravanSessionById, type HaravanSessionRow, updateSessionTokens } from '../../db/sessionStore.js';
import { logger } from '../../lib/logger.js';
import { sendError } from '../../lib/http/sendError.js';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { ORG_CONTEXT_HEADER } from '../../../shared/constants/orgSession.js';
import { isOrgContextMismatch } from './orgContext.js';
import { setRequestOrgId } from '../../lib/requestContext.js';
import type { HaravanRequest } from '../types/index.js';
import { getHaravanAuthConfig, SESSION_COOKIE, SESSION_COOKIE_MAX_AGE_MS, TOKEN_REFRESH_SKEW_MS } from './config.js';
import { refreshTokens } from './oauth.js';

export { SESSION_COOKIE };

export function setSessionCookie(res: Response, sessionId: string): void {
  res.cookie(SESSION_COOKIE, sessionId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: getHaravanAuthConfig().secureCookies,
    path: '/',
    maxAge: SESSION_COOKIE_MAX_AGE_MS,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE, { path: '/' });
}

/** Gộp các lần refresh đồng thời của cùng 1 session (refresh_token thường chỉ dùng được 1 lần). */
const refreshing = new Map<string, Promise<HaravanSessionRow>>();

export async function refreshIfExpiring(row: HaravanSessionRow): Promise<HaravanSessionRow> {
  const expiresAt = Date.parse(row.token_expires_at);
  if (!row.refresh_token || !Number.isFinite(expiresAt) || expiresAt - Date.now() > TOKEN_REFRESH_SKEW_MS) {
    return row;
  }
  const inflight = refreshing.get(row.id);
  if (inflight) return inflight;

  const job = (async () => {
    const tokens = await refreshTokens(row.refresh_token!);
    if (!tokens) return row; // giữ token cũ; call Haravan sau đó sẽ báo lỗi rõ ràng
    const next = {
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token ?? row.refresh_token,
      id_token: tokens.id_token ?? row.id_token,
      token_expires_at: new Date(Date.now() + tokens.expires_in * 1000),
    };
    await updateSessionTokens(row.id, next);
    logger.info('access token refreshed', { org_id: row.orgid });
    return { ...row, ...next, token_expires_at: next.token_expires_at.toISOString() };
  })().finally(() => refreshing.delete(row.id));

  refreshing.set(row.id, job);
  return job;
}

/** Bắt buộc có session hợp lệ; tự refresh access token khi sắp hết hạn (thay cho endpoint /refresh). */
export async function loadHaravanSession(req: HaravanRequest, res: Response, next: NextFunction): Promise<void> {
  const sid = req.cookies?.[SESSION_COOKIE] as string | undefined;
  if (!sid) {
    sendError(res, ApiErrorCode.Unauthorized);
    return;
  }
  try {
    const row = await getHaravanSessionById(sid);
    if (!row) {
      sendError(res, ApiErrorCode.Unauthorized);
      return;
    }
    if (isOrgContextMismatch(req.get(ORG_CONTEXT_HEADER), row.orgid)) {
      logger.warn('session org mismatch', { org_id: row.orgid, expected_org: req.get(ORG_CONTEXT_HEADER) });
      sendError(res, ApiErrorCode.OrgMismatch);
      return;
    }
    req.haravanSession = await refreshIfExpiring(row).catch((err: unknown) => {
      logger.warn('token refresh failed — dùng token hiện tại', { org_id: row.orgid, err });
      return row;
    });
    setRequestOrgId(row.orgid != null ? String(row.orgid) : null);
    next();
  } catch (err) {
    logger.error('load session failed', { err });
    sendError(res, ApiErrorCode.SessionError);
  }
}
