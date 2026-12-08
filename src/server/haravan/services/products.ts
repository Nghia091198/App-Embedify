import { CONTENT_SCAN_BATCH_SIZE } from '../../../shared/constants/contentList.js';
import { matchesStockFilter, ProductStockFilter } from '../../../shared/constants/productStock.js';
import type {
  AdminContentListItem,
  AdminContentsScanPage,
  AdminProductsResponse,
  ProductCustomCollectionItem,
  ProductSnapshot,
} from '../../../shared/types/widget.js';
import { logger } from '../../lib/logger.js';
import { createOmniClient, type OmniQuery, type OmniResult } from '../api/client.js';
import type { HrvProduct } from '../types/index.js';
import { type ContentScanInput, scanForPage } from './contentScan.js';
import { toProductListItem, toProductSnapshot } from './productSnapshot.js';
import { HTTP_UNPROCESSABLE, listProductsAroundBroken } from './productWindows.js';

/** Field cần cho danh sách picker — giảm payload so với lấy cả sản phẩm. */
const PRODUCT_LIST_FIELDS = 'id,title,handle,variants,images,image,published,published_at,available';
/** Haravan thường trả ~50/trang; dùng 50 để phân biệt “trang đầy” với hết catalog khi tìm kiếm. */
const SEARCH_BATCH_SIZE = 50;
const PRODUCT_INDEX_FIELDS = `${PRODUCT_LIST_FIELDS},tags,product_type,vendor,updated_at`;
const SEARCH_MAX_API_PAGES = 200;
const COLLECTION_PAGE_LIMIT = 250;
const COLLECTION_MAX_PAGES = 40;
const SNAPSHOT_RETRY_ATTEMPTS = 3;
const SNAPSHOT_RETRY_BASE_DELAY_MS = 350;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function listProductsResilient(accessToken: string, query: OmniQuery): Promise<OmniResult<HrvProduct[]>> {
  const first = await createOmniClient(accessToken).products.list(query);
  if (first.status !== HTTP_UNPROCESSABLE) return first;
  const aroundBroken = await listProductsAroundBroken(accessToken, query);
  logger.warn('haravan products.list 422, retried around broken products', {
    page: query.page ?? null,
    limit: query.limit ?? null,
    collection_id: query.collection_id ?? null,
    retry_ok: aroundBroken !== null,
    returned: aroundBroken?.data?.length ?? null,
  });
  return aroundBroken ?? first;
}

async function fetchProductPage(
  accessToken: string,
  page: number,
  limit: number,
  collectionId?: string,
): Promise<HrvProduct[]> {
  const r = await listProductsResilient(accessToken, {
    page,
    limit,
    fields: PRODUCT_LIST_FIELDS,
    collection_id: collectionId,
  });
  if (!r.ok || !Array.isArray(r.data)) {
    logger.warn('haravan products.list failed, treated as empty', { page, limit, collection_id: collectionId ?? null, status: r.status, error: r.error ?? null });
    return [];
  }
  return r.data;
}

interface HiddenFilterStats {
  scanned: number;
  hidden: number;
  missingPublishedAt: number;
}

function hiddenFilterStatsOf(raw: readonly HrvProduct[]): HiddenFilterStats {
  const items = raw.map(toProductListItem);
  return {
    scanned: raw.length,
    hidden: items.filter((item) => item.published === false).length,
    missingPublishedAt: raw.filter((p) => p.published_at == null).length,
  };
}

function addStats(total: HiddenFilterStats, next: HiddenFilterStats): void {
  total.scanned += next.scanned;
  total.hidden += next.hidden;
  total.missingPublishedAt += next.missingPublishedAt;
}

function warnIfEverythingHidden(source: string, stats: HiddenFilterStats, shown: number, showHidden: boolean): void {
  if (showHidden || shown > 0 || stats.hidden === 0) return;
  logger.warn('product list empty: every product treated as hidden (published=false)', {
    source,
    scanned: stats.scanned,
    hidden: stats.hidden,
    missing_published_at: stats.missingPublishedAt,
  });
}

export class ProductCatalogError extends Error {
  constructor(
    readonly page: number,
    readonly status: number,
    readonly reason: string,
  ) {
    super(`product_catalog_page_failed:${page}:${status}`);
  }
}

/** Một trang catalog để dựng chỉ mục gợi ý. Lỗi thì ném, KHÔNG coi là hết catalog. */
export async function fetchProductIndexPage(accessToken: string, page: number, limit: number): Promise<HrvProduct[]> {
  const r = await listProductsResilient(accessToken, { page, limit, fields: PRODUCT_INDEX_FIELDS });
  if (!r.ok || !Array.isArray(r.data)) throw new ProductCatalogError(page, r.status, r.error ?? 'http');
  return r.data;
}
function matchesSearch(p: HrvProduct, query: string): boolean {
  const title = String(p.title ?? '').toLowerCase();
  const handle = String(p.handle ?? '').toLowerCase();
  if (title.includes(query) || handle.includes(query)) return true;
  const variants = Array.isArray(p.variants) ? p.variants : [];
  return variants.some((v) => v.sku != null && String(v.sku).toLowerCase().includes(query));
}

/**
 * Danh sách sản phẩm cho picker.
 * - Không tìm kiếm: lấy đúng 1 trang từ Haravan.
 * - Có tìm kiếm: Haravan không có API search theo title/SKU → quét lần lượt các trang rồi lọc, phân trang ở server.
 */
export async function listProductsPage(
  accessToken: string,
  page: number,
  limit: number,
  q: string,
  collectionId?: string,
): Promise<AdminProductsResponse> {
  const query = q.trim().toLowerCase();
  const cid = collectionId?.trim() || undefined;

  if (!query) {
    const raw = await fetchProductPage(accessToken, page, limit, cid);
    return { items: raw.map(toProductListItem), page, page_size: limit, has_more: raw.length >= limit };
  }

  const matches: AdminContentListItem[] = [];
  for (let apiPage = 1; apiPage <= SEARCH_MAX_API_PAGES; apiPage += 1) {
    const raw = await fetchProductPage(accessToken, apiPage, SEARCH_BATCH_SIZE, cid);
    if (raw.length === 0) break;
    for (const p of raw) if (matchesSearch(p, query)) matches.push(toProductListItem(p));
    if (raw.length < SEARCH_BATCH_SIZE) break;
  }
  const start = (page - 1) * limit;
  return {
    items: matches.slice(start, start + limit),
    page,
    page_size: limit,
    has_more: matches.length > start + limit,
  };
}

export interface ListProductsByStockInput {
  accessToken: string;
  page: number;
  limit: number;
  q: string;
  collectionId?: string;
  stock: ProductStockFilter;
  showHidden: boolean;
}

/** Lọc còn hàng / hết hàng: Haravan không có tham số này → quét các trang rồi lọc, phân trang ở server. */
export async function listProductsByStock({
  accessToken,
  page,
  limit,
  q,
  collectionId,
  stock,
  showHidden,
}: ListProductsByStockInput): Promise<AdminProductsResponse> {
  const query = q.trim().toLowerCase();
  const cid = collectionId?.trim() || undefined;
  const stats: HiddenFilterStats = { scanned: 0, hidden: 0, missingPublishedAt: 0 };
  const result = await scanForPage({
    fetchBatch: async (apiPage) => {
      const raw = await fetchProductPage(accessToken, apiPage, CONTENT_SCAN_BATCH_SIZE, cid);
      addStats(stats, hiddenFilterStatsOf(raw));
      return { items: raw.map((p) => ({ raw: p, item: toProductListItem(p) })), rawCount: raw.length };
    },
    accept: ({ raw, item }) =>
      matchesStockFilter(item.available, stock) &&
      (showHidden || item.published !== false) &&
      (!query || matchesSearch(raw, query)),
    page,
    limit,
  });
  if (!query && stock === ProductStockFilter.All) warnIfEverythingHidden('picker', stats, result.items.length, showHidden);
  return { items: result.items.map(({ item }) => item), page, page_size: limit, has_more: result.has_more };
}
export interface ProductContentScanInput extends ContentScanInput {
  showHidden: boolean;
}

function toContentRow(p: AdminContentListItem): AdminContentListItem {
  return {
    id: p.id,
    title: p.title,
    handle: p.handle,
    sku: p.sku,
    price: p.price,
    available: p.available,
    published: p.published,
    thumbnail: p.thumbnail,
  };
}

/** Sản phẩm dưới dạng "nội dung" (tab Sản phẩm ở màn chọn nội dung). */
export async function listProductsAsContent({
  accessToken,
  page,
  limit,
  q,
  showHidden,
  excludeIds,
}: ProductContentScanInput): Promise<AdminContentsScanPage> {
  const query = q.trim().toLowerCase();

  if (!query && !excludeIds) {
    const result = await listProductsPage(accessToken, page, limit, q);
    const visible = showHidden ? result.items : result.items.filter((p) => p.published !== false);
    warnIfEverythingHidden(
      'content_list',
      { scanned: result.items.length, hidden: result.items.length - visible.length, missingPublishedAt: 0 },
      visible.length,
      showHidden,
    );
    return {
      items: visible.map(toContentRow),
      page,
      page_size: limit,
      has_more: result.has_more,
      truncated: false,
      scanned: result.items.length,
    };
  }

  const stats: HiddenFilterStats = { scanned: 0, hidden: 0, missingPublishedAt: 0 };
  const result = await scanForPage({
    fetchBatch: async (apiPage) => {
      const raw = await fetchProductPage(accessToken, apiPage, CONTENT_SCAN_BATCH_SIZE);
      addStats(stats, hiddenFilterStatsOf(raw));
      return { items: raw.map((p) => ({ raw: p, item: toProductListItem(p) })), rawCount: raw.length };
    },
    accept: ({ raw, item }) =>
      !excludeIds?.has(item.id) &&
      (showHidden || item.published !== false) &&
      (!query || matchesSearch(raw, query)),
    page,
    limit,
  });
  if (!query) warnIfEverythingHidden('content_list_scan', stats, result.items.length, showHidden);
  return {
    items: result.items.map(({ item }) => toContentRow(item)),
    page,
    page_size: limit,
    has_more: result.has_more,
    truncated: result.truncated,
    scanned: result.scanned,
  };
}

/** Toàn bộ nhóm sản phẩm (custom collection) cho bộ lọc picker, sắp theo tên. */
export async function listAllCustomCollectionsForPicker(accessToken: string): Promise<ProductCustomCollectionItem[]> {
  const omni = createOmniClient(accessToken);
  const out: ProductCustomCollectionItem[] = [];
  for (let page = 1; page <= COLLECTION_MAX_PAGES; page += 1) {
    const r = await omni.customCollections.list({
      page,
      limit: COLLECTION_PAGE_LIMIT,
      published_status: 'any',
      fields: 'id,title,handle',
    });
    const batch = r.ok && r.data ? r.data : [];
    if (batch.length === 0) break;
    for (const c of batch) {
      out.push({ id: String(c.id ?? ''), title: String(c.title ?? ''), handle: String(c.handle ?? '') });
    }
    if (batch.length < COLLECTION_PAGE_LIMIT) break;
  }
  out.sort((a, b) => a.title.localeCompare(b.title, 'vi', { sensitivity: 'base' }));
  return out.filter((c) => c.id.length > 0);
}

async function fetchProductsDetail(accessToken: string, ids: string[]): Promise<HrvProduct[]> {
  const omni = createOmniClient(accessToken);
  const out: HrvProduct[] = [];
  for (const id of [...new Set(ids)].filter(Boolean)) {
    const r = await omni.products.get(id);
    if (r.ok && r.data) out.push(r.data);
  }
  return out;
}

export async function fetchProductsByIds(accessToken: string, ids: string[]): Promise<AdminContentListItem[]> {
  return (await fetchProductsDetail(accessToken, ids)).map(toProductListItem);
}

export async function fetchProductSnapshotsByIds(accessToken: string, ids: string[]): Promise<ProductSnapshot[]> {
  return (await fetchProductsDetail(accessToken, ids)).map(toProductSnapshot);
}

/** Như fetchProductSnapshotsByIds nhưng thử lại khi Haravan trả thiếu sản phẩm (race ngay sau khi lưu / rate limit nhẹ). */
export async function fetchProductSnapshotsByIdsWithRetry(accessToken: string, ids: string[]): Promise<ProductSnapshot[]> {
  const wanted = [...new Set(ids.map(String))].filter(Boolean);
  if (wanted.length === 0) return [];
  const found = new Map<string, ProductSnapshot>();
  for (let attempt = 1; attempt <= SNAPSHOT_RETRY_ATTEMPTS; attempt += 1) {
    for (const s of await fetchProductSnapshotsByIds(accessToken, wanted)) found.set(String(s.id), s);
    if (found.size >= wanted.length) break;
    if (attempt < SNAPSHOT_RETRY_ATTEMPTS) await wait(SNAPSHOT_RETRY_BASE_DELAY_MS * attempt);
  }
  return [...found.values()];
}

/** Chi tiết tối thiểu (id, title, handle, body_html) cho màn soạn block. */
export async function getProductDetail(accessToken: string, productId: string) {
  const r = await createOmniClient(accessToken).products.get(productId);
  if (!r.ok || !r.data) return null;
  const p = r.data;
  return {
    id: String(p.id),
    title: String(p.title ?? ''),
    handle: String(p.handle ?? ''),
    body_html: String(p.body_html ?? ''),
  };
}
