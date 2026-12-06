import { ApiRoute } from '../../../shared/constants/apiRoutes.js';
import { fetchProductIndexPage } from '../../haravan/services/products.js';
import { logger } from '../../lib/logger.js';
import { buildCatalogStats } from './catalogStats.js';
import { PRODUCT_INDEX_MAX_PAGES, PRODUCT_INDEX_MAX_TOTAL_PRODUCTS, PRODUCT_INDEX_PAGE_LIMIT } from './constants.js';
import { type IndexedProduct, type ProductIndex, toIndexedProduct } from './productIndex.js';

export interface BuildProductIndexInput {
  orgId: string;
  accessToken: string;
  now?: () => number;
}

export async function buildProductIndex({ orgId, accessToken, now = () => Date.now() }: BuildProductIndexInput): Promise<ProductIndex> {
  const startedAt = now();
  const products = new Map<string, IndexedProduct>();
  let pages = 0;
  let truncated = true;

  for (let page = 1; page <= PRODUCT_INDEX_MAX_PAGES; page += 1) {
    const raw = await fetchProductIndexPage(accessToken, page, PRODUCT_INDEX_PAGE_LIMIT);
    const before = products.size;
    for (const item of raw) products.set(String(item.id), toIndexedProduct(item));
    pages = page;
    logger('buildProductIndex', ApiRoute.AdminContentSuggestions, undefined, {
      org_id: orgId,
      page,
      received: raw.length,
      added: products.size - before,
    });
    if (raw.length === 0) {
      truncated = false;
      break;
    }
    if (products.size >= PRODUCT_INDEX_MAX_TOTAL_PRODUCTS) break;
    if (products.size === before) {
      truncated = false;
      logger.warn('product index page added nothing new, stop scanning', { org_id: orgId, page });
      break;
    }
  }

  const stats = buildCatalogStats(products.values());
  const builtAt = now();
  logger('buildProductIndex', ApiRoute.AdminContentSuggestions, undefined, {
    org_id: orgId,
    product_count: products.size,
    pages,
    duration_ms: builtAt - startedAt,
    truncated,
  });
  if (truncated) logger.warn('product index hit size limit', { org_id: orgId, pages });
  return { builtAt, truncated, products, stats };
}
