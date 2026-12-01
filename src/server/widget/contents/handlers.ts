import type { Response } from 'express';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { ApiRoute } from '../../../shared/constants/apiRoutes.js';
import { ContentType, isMissingBlogId, parseContentType } from '../../../shared/constants/contentType.js';
import type { ContentRef } from '../../../shared/types/widget.js';
import {
  hasConfiguredContent,
  listDistinctConfiguredContentKeys,
  paginateConfiguredKeys,
} from '../../db/widgetBlocksConfigured.js';
import { getWidgetConfigParsed } from '../../db/widgetConfig.js';
import { countBlocksByContentIds } from '../../db/widgetBlockCounts.js';
import { getArticle, getPage, listArticlesAggregated, listPagesContent } from '../../haravan/services/contents.js';
import { getProductDetail, listProductsAsContent } from '../../haravan/services/products.js';
import type { HaravanRequest } from '../../haravan/types/index.js';
import { sendError } from '../../lib/http/sendError.js';
import { logger } from '../../lib/logger.js';
import { noStore, requireAccessToken, requireShopSession } from '../http.js';
import { hydrateConfiguredContentItems } from './configuredContentList.js';

const CONTENT_LIST_PAGE_SIZE = 20;
const CONFIGURED_PAGE_SIZE = { min: 1, max: 50, fallback: 20 } as const;

function parsePage(raw: unknown): number {
  return Math.max(1, Number(raw ?? 1));
}

// ─── GET /api/admin/contents?type&page&q ────────────────────
function listContentsOfType(input: { token: string; type: ContentType; page: number; q: string; showHiddenProducts: boolean }) {
  const { token, type, page, q, showHiddenProducts } = input;
  switch (type) {
    case ContentType.Article:
      return listArticlesAggregated(token, page, CONTENT_LIST_PAGE_SIZE, q);
    case ContentType.Page:
      return listPagesContent(token, page, CONTENT_LIST_PAGE_SIZE, q);
    case ContentType.Product:
      return listProductsAsContent(token, page, CONTENT_LIST_PAGE_SIZE, q, showHiddenProducts);
    default: {
      const unhandled: never = type;
      return unhandled;
    }
  }
}

export async function adminListContents(req: HaravanRequest, res: Response): Promise<void> {
  const shop = requireShopSession(req, res);
  if (!shop) return;
  const type = parseContentType(String(req.query.type ?? '')) ?? ContentType.Article;
  const cfg = await getWidgetConfigParsed(shop.orgId);
  const data = await listContentsOfType({
    token: shop.token,
    type,
    page: parsePage(req.query.page),
    q: String(req.query.q ?? ''),
    showHiddenProducts: cfg.show_hidden_products,
  });
  const counts = await countBlocksByContentIds(
    shop.orgId,
    type,
    data.items.map((it) => String(it.id)),
  ).catch((err: unknown) => {
    logger('adminListContents', ApiRoute.AdminContents, err, { org_id: shop.orgId, step: 'count_blocks' });
    return null;
  });
  const items = counts ? data.items.map((it) => ({ ...it, block_count: counts.get(String(it.id)) ?? 0 })) : data.items;
  noStore(res).json({ ...data, items });
}

// ─── GET /api/admin/content-detail?type&id&blog_id ──────────
function fetchContentDetail(token: string, content: ContentRef) {
  switch (content.type) {
    case ContentType.Article:
      return getArticle(token, content.blogId ?? '', content.id);
    case ContentType.Page:
      return getPage(token, content.id);
    case ContentType.Product:
      return getProductDetail(token, content.id);
    default: {
      const unhandled: never = content.type;
      return unhandled;
    }
  }
}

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
