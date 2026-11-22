import type { NextFunction, Response } from 'express';
import { ApiErrorCode } from '../../shared/constants/apiErrors.js';
import type { HaravanSessionRow } from '../db/sessionStore.js';
import type { HaravanRequest } from '../haravan/types/index.js';
import { sendError } from '../lib/http/sendError.js';
import { logger } from '../lib/logger.js';

type HaravanHandler = (req: HaravanRequest, res: Response, next: NextFunction) => void | Promise<void>;

/** Mẫu route Express (`/api/admin/blocks/:contentType/:contentId`) — gom log theo endpoint, không theo id. */
function routePattern(req: HaravanRequest): string {
  const pattern: unknown = req.route?.path;
  return typeof pattern === 'string' ? pattern : req.path;
}

/**
 * Bọc handler async: lỗi không bắt → `logger(tên handler, mẫu route, err)` + 500 kèm request_id.
 * Mọi route có log lỗi đủ "hàm nào, API nào" mà handler không phải tự viết.
 */
export function asyncMw(fn: HaravanHandler): (req: HaravanRequest, res: Response, next: NextFunction) => void {
  return (req, res, next) => {
    void Promise.resolve(fn(req, res, next)).catch((err: unknown) => {
      logger(fn.name || 'anonymousHandler', routePattern(req), err);
      if (!res.headersSent) sendError(res, ApiErrorCode.InternalError, { request_id: res.getHeader('x-request-id') ?? null });
    });
  };
}

export interface ShopSession {
  orgId: string;
  token: string;
  session: HaravanSessionRow;
}

/** Session có đủ org + access token. Thiếu → trả `missingCode` (mặc định no_org) và null. */
export function requireShopSession(
  req: HaravanRequest,
  res: Response,
  missingCode: ApiErrorCode = ApiErrorCode.NoOrg,
): ShopSession | null {
  const session = req.haravanSession;
  const orgId = session?.orgid;
  const token = session?.access_token;
  if (!session || !orgId || !token) {
    sendError(res, missingCode);
    return null;
  }
  return { orgId: String(orgId), token, session };
}

/** Chỉ cần access token Haravan (không cần org). Thiếu → trả `missingCode` và null. */
export function requireAccessToken(
  req: HaravanRequest,
  res: Response,
  missingCode: ApiErrorCode = ApiErrorCode.Unauthorized,
): string | null {
  const token = req.haravanSession?.access_token;
  if (!token) {
    sendError(res, missingCode);
    return null;
  }
  return token;
}

/** Dữ liệu admin luôn mới — không cho trình duyệt / proxy cache. */
export function noStore(res: Response): Response {
  return res.setHeader('Cache-Control', 'no-store');
}
