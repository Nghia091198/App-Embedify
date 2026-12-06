import type { Response } from 'express';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { ApiRoute } from '../../../shared/constants/apiRoutes.js';
import { isMissingBlogId, parseContentType } from '../../../shared/constants/contentType.js';
import type { ContentRef } from '../../../shared/types/widget.js';
import {
  hasConfiguredContent,
  listDistinctConfiguredContentKeys,
  paginateConfiguredKeys,
} from '../../db/widgetBlocksConfigured.js';
import type { HaravanRequest } from '../../haravan/types/index.js';
import { sendError } from '../../lib/http/sendError.js';
import { logger } from '../../lib/logger.js';
import { noStore, requireAccessToken, requireShopSession } from '../http.js';
import { hydrateConfiguredContentItems } from './configuredContentList.js';
import { fetchContentDetail } from './fetchContentDetail.js';

const CONFIGURED_PAGE_SIZE = { min: 1, max: 50, fallback: 20 } as const;

function parsePage(raw: unknown): number {
  return Math.max(1, Number(raw ?? 1));
}

// ─── GET /api/admin/content-detail?type&id&blog_id ──────────
export async function adminContentDetail(req: HaravanRequest, res: Response): Promise<void> {
  const token = requireAccessToken(req, res);
  if (!token) return;
  const type = parseContentType(String(req.query.type ?? ''));
  const id = String(req.query.id ?? '').trim();
  if (!type || !id) {
    sendError(res, ApiErrorCode.BadParams);
    return;
  }
  const content: ContentRef = { type, id, blogId: String(req.query.blog_id ?? '').trim() };
  if (isMissingBlogId(content)) {
    sendError(res, ApiErrorCode.BlogIdRequired);
    return;
  }
  res.json((await fetchContentDetail(token, content)) ?? null);
}

// ─── GET /api/admin/contents-with-blocks/has?type ───────────
export async function adminContentsWithBlocksHas(req: HaravanRequest, res: Response): Promise<void> {
  const orgId = req.haravanSession?.orgid;
  if (!orgId) {
    sendError(res, ApiErrorCode.NoOrg);
    return;
  }
  const type = parseContentType(String(req.query.type ?? ''));
  if (!type) {
    sendError(res, ApiErrorCode.BadParams);
    return;
  }
  try {
    noStore(res).json({ has: await hasConfiguredContent(String(orgId), type) });
  } catch (err) {
    logger('adminContentsWithBlocksHas', ApiRoute.AdminContentsWithBlocksHas, err, { org_id: orgId });
    sendError(res, ApiErrorCode.InternalError);
  }
}

// ─── GET /api/admin/contents-with-blocks?type&page&page_size ─
export async function adminListContentsWithBlocks(req: HaravanRequest, res: Response): Promise<void> {
  const shop = requireShopSession(req, res);
  if (!shop) return;
  const type = parseContentType(String(req.query.type ?? ''));
  if (!type) {
    sendError(res, ApiErrorCode.BadParams);
    return;
  }
  const page = parsePage(req.query.page);
  const pageSize = Math.min(
    CONFIGURED_PAGE_SIZE.max,
    Math.max(CONFIGURED_PAGE_SIZE.min, Number(req.query.page_size ?? CONFIGURED_PAGE_SIZE.fallback)),
  );
  try {
    const keys = await listDistinctConfiguredContentKeys(shop.orgId, type);
    const { slice, has_more, total } = paginateConfiguredKeys(keys, page, pageSize);
    const items = await hydrateConfiguredContentItems({ accessToken: shop.token, contentType: type, keys: slice });
    noStore(res).json({ items, page, page_size: pageSize, has_more, total });
  } catch (err) {
    logger('adminListContentsWithBlocks', ApiRoute.AdminContentsWithBlocks, err, { org_id: shop.orgId });
    sendError(res, ApiErrorCode.InternalError);
  }
}
