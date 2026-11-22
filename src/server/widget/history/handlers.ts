import type { Response } from 'express';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { ApiRoute } from '../../../shared/constants/apiRoutes.js';
import type { AdminBlockHistoryPage } from '../../../shared/types/adminApi.js';
import { enrichBlockHistoryItems } from '../../db/widgetBlockHistoryEnrich.js';
import { listBlockHistory } from '../../db/widgetBlockHistory.js';
import type { HaravanRequest } from '../../haravan/types/index.js';
import { sendError } from '../../lib/http/sendError.js';
import { logger } from '../../lib/logger.js';
import { noStore, requireShopSession } from '../http.js';
import { resolveOperatorEmailForSession } from '../operatorEmail.js';

const HISTORY_LIMIT = { min: 1, max: 100, fallback: 10 } as const;

function parseLimit(raw: unknown): number {
  const n = parseInt(String(raw ?? HISTORY_LIMIT.fallback), 10) || HISTORY_LIMIT.fallback;
  return Math.min(HISTORY_LIMIT.max, Math.max(HISTORY_LIMIT.min, n));
}

function parseOffset(raw: unknown): number {
  return Math.max(0, parseInt(String(raw ?? 0), 10) || 0);
}

// ─── GET /api/admin/block-history?limit&offset ──────────────
export async function adminGetBlockHistory(req: HaravanRequest, res: Response): Promise<void> {
  const shop = requireShopSession(req, res);
  if (!shop) return;
  const limit = parseLimit(req.query.limit);
  const offset = parseOffset(req.query.offset);
  try {
    const operatorEmail = await resolveOperatorEmailForSession(shop.session, shop.token);
    const { items, total } = await listBlockHistory(shop.orgId, { limit, offset });
    const page: AdminBlockHistoryPage = {
      items: await enrichBlockHistoryItems(shop.orgId, items, shop.token),
      total,
      limit,
      offset,
      operator_email: operatorEmail,
      shop_email: operatorEmail,
    };
    noStore(res).json(page);
  } catch (err) {
    logger('adminGetBlockHistory', ApiRoute.AdminBlockHistory, err, { org_id: shop.orgId });
    sendError(res, ApiErrorCode.InternalError);
  }
}
