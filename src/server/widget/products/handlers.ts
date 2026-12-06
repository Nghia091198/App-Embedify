import type { Response } from 'express';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { ApiRoute } from '../../../shared/constants/apiRoutes.js';
import { ProductStockFilter, parseProductStockFilter } from '../../../shared/constants/productStock.js';
import { getWidgetConfigParsed } from '../../db/widgetConfig.js';
import {
  fetchProductSnapshotsByIdsWithRetry,
  listAllCustomCollectionsForPicker,
  listProductsByStock,
  listProductsPage,
} from '../../haravan/services/products.js';
import type { HaravanRequest } from '../../haravan/types/index.js';
import { sendError } from '../../lib/http/sendError.js';
import { logger } from '../../lib/logger.js';
import { noStore, requireAccessToken, requireShopSession } from '../http.js';

const PRODUCT_PAGE_SIZE = 20;
/** Giới hạn mỗi request — client (productsService) cắt cùng số này. */
const MAX_SNAPSHOT_IDS_PER_REQUEST = 50;

// ─── GET /api/admin/products?page&q&collection_id&stock ─────
export async function adminListProducts(req: HaravanRequest, res: Response): Promise<void> {
  const shop = requireShopSession(req, res);
  if (!shop) return;
  const page = Math.max(1, Number(req.query.page ?? 1));
  const q = String(req.query.q ?? '');
  const collectionId = String(req.query.collection_id ?? '').trim() || undefined;
  const stock = parseProductStockFilter(req.query.stock);
  const cfg = await getWidgetConfigParsed(shop.orgId);
  if (stock !== ProductStockFilter.All) {
    const filtered = await listProductsByStock({
      accessToken: shop.token,
      page,
      limit: PRODUCT_PAGE_SIZE,
      q,
      collectionId,
      stock,
      showHidden: cfg.show_hidden_products,
    });
    noStore(res).json(filtered);
    return;
  }
  const data = await listProductsPage(shop.token, page, PRODUCT_PAGE_SIZE, q, collectionId);
  const items = cfg.show_hidden_products ? data.items : data.items.filter((p) => p.published !== false);
  noStore(res).json({ items, page: data.page, page_size: data.page_size, has_more: data.has_more });
}

// ─── GET /api/admin/product-collections ─────────────────────
export async function adminListProductCollections(req: HaravanRequest, res: Response): Promise<void> {
  const token = requireAccessToken(req, res, ApiErrorCode.NoOrg);
  if (!token) return;
  try {
    noStore(res).json({ items: await listAllCustomCollectionsForPicker(token) });
  } catch (err) {
    logger('adminListProductCollections', ApiRoute.AdminProductCollections, err);
    sendError(res, ApiErrorCode.InternalError);
  }
}

// ─── POST /api/admin/product-snapshots { ids } ──────────────
export async function adminProductSnapshots(req: HaravanRequest, res: Response): Promise<void> {
  const token = requireAccessToken(req, res);
  if (!token) return;
  const raw = ((req.body ?? {}) as { ids?: unknown }).ids;
  const ids = Array.isArray(raw) ? raw.map((x) => String(x).trim()).filter(Boolean) : [];
  if (ids.length === 0) {
    sendError(res, ApiErrorCode.MissingIds);
    return;
  }
  const snapshots = await fetchProductSnapshotsByIdsWithRetry(token, ids.slice(0, MAX_SNAPSHOT_IDS_PER_REQUEST));
  res.json({ snapshots });
}
