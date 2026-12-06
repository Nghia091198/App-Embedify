import { CONFIGURED_SEARCH_MAX_KEYS } from '../../../shared/constants/contentList.js';
import { ContentBlockStatus } from '../../../shared/constants/contentStatus.js';
import { ContentType } from '../../../shared/constants/contentType.js';
import type { AdminContentListResponse, AdminContentRow } from '../../../shared/types/adminApi.js';
import type { AdminContentListItem, AdminContentsScanPage } from '../../../shared/types/widget.js';
import { countBlocksByContentIds, NO_BLOCK_STATS } from '../../db/widgetBlockCounts.js';
import { listDistinctConfiguredContentKeys, paginateConfiguredKeys } from '../../db/widgetBlocksConfigured.js';
import { getWidgetConfigParsed } from '../../db/widgetConfig.js';
import { listArticlesAggregated, listPagesContent } from '../../haravan/services/contents.js';
import { listProductsAsContent } from '../../haravan/services/products.js';
import { hydrateConfiguredContentItems } from './configuredContentList.js';

export class DatabaseUnavailableError extends Error {}

export interface LoadAdminContentListInput {
  orgId: string;
  token: string;
  type: ContentType;
  q: string;
  status: ContentBlockStatus | undefined;
  page: number;
  pageSize: number;
}

async function fromDatabase<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (err) {
    throw new DatabaseUnavailableError('database query failed', { cause: err });
  }
}

async function shouldShowHiddenProducts(orgId: string): Promise<boolean> {
  return (await fromDatabase(() => getWidgetConfigParsed(orgId))).show_hidden_products;
}

function scanContents(input: {
  token: string;
  type: ContentType;
  q: string;
  page: number;
  pageSize: number;
  showHidden: boolean;
  excludeIds?: ReadonlySet<string>;
}): Promise<AdminContentsScanPage> {
  const { token, type, q, page, pageSize, showHidden, excludeIds } = input;
  const scan = { accessToken: token, page, limit: pageSize, q, excludeIds };
  switch (type) {
    case ContentType.Article:
      return listArticlesAggregated(scan);
    case ContentType.Page:
      return listPagesContent(scan);
    case ContentType.Product:
      return listProductsAsContent({ ...scan, showHidden });
    default: {
      const unhandled: never = type;
      return unhandled;
    }
  }
}

async function attachBlockStats(
  orgId: string,
  type: ContentType,
  items: readonly AdminContentListItem[],
): Promise<AdminContentRow[]> {
  const stats = await fromDatabase(() =>
    countBlocksByContentIds(
      orgId,
      type,
      items.map((item) => item.id),
    ),
  );
  return items.map((item) => ({ ...item, ...(stats.get(item.id) ?? NO_BLOCK_STATS) }));
}

function matchesTitleOrHandle(item: AdminContentListItem, query: string): boolean {
  return item.title.toLowerCase().includes(query) || item.handle.toLowerCase().includes(query);
}

async function loadAll(input: LoadAdminContentListInput): Promise<AdminContentListResponse> {
  const { orgId, token, type, q, page, pageSize } = input;
  const scan = await scanContents({ token, type, q, page, pageSize, showHidden: await shouldShowHiddenProducts(orgId) });
  return {
    items: await attachBlockStats(orgId, type, scan.items),
    page,
    page_size: pageSize,
    has_more: scan.has_more,
    truncated: scan.truncated,
    scanned: scan.scanned,
  };
}

async function loadEmpty(input: LoadAdminContentListInput): Promise<AdminContentListResponse> {
  const { orgId, token, type, q, page, pageSize } = input;
  const keys = await fromDatabase(() => listDistinctConfiguredContentKeys(orgId, type));
  const scan = await scanContents({
    token,
    type,
    q,
    page,
    pageSize,
    showHidden: await shouldShowHiddenProducts(orgId),
    excludeIds: new Set(keys.map((key) => key.content_id)),
  });
  const rows = await attachBlockStats(orgId, type, scan.items);
  return {
    items: rows.filter((row) => row.block_count === 0),
    page,
    page_size: pageSize,
    has_more: scan.has_more,
    truncated: scan.truncated,
    scanned: scan.scanned,
  };
}

async function loadConfigured(input: LoadAdminContentListInput): Promise<AdminContentListResponse> {
  const { orgId, token, type, q, page, pageSize } = input;
  const keys = await fromDatabase(() => listDistinctConfiguredContentKeys(orgId, type));
  const query = q.toLowerCase();

  let items: AdminContentListItem[];
  let hasMore: boolean;
  let truncated = false;
  let scanned = keys.length;

  if (!query) {
    const { slice, has_more } = paginateConfiguredKeys(keys, page, pageSize);
    items = await hydrateConfiguredContentItems({ accessToken: token, contentType: type, keys: slice });
    hasMore = has_more;
  } else {
    const searchedKeys = keys.slice(0, CONFIGURED_SEARCH_MAX_KEYS);
    truncated = keys.length > searchedKeys.length;
    scanned = searchedKeys.length;
    const hydrated = await hydrateConfiguredContentItems({ accessToken: token, contentType: type, keys: searchedKeys });
    const matches = hydrated.filter((item) => matchesTitleOrHandle(item, query));
    const start = (page - 1) * pageSize;
    items = matches.slice(start, start + pageSize);
    hasMore = matches.length > start + pageSize;
  }

  const rows = await attachBlockStats(orgId, type, items);
  return {
    items: rows.filter((row) => row.block_count > 0),
    page,
    page_size: pageSize,
    has_more: hasMore,
    truncated,
    scanned,
  };
}

export function loadAdminContentList(input: LoadAdminContentListInput): Promise<AdminContentListResponse> {
  switch (input.status) {
    case undefined:
      return loadAll(input);
    case ContentBlockStatus.Configured:
      return loadConfigured(input);
    case ContentBlockStatus.Empty:
      return loadEmpty(input);
    default: {
      const unhandled: never = input.status;
      return unhandled;
    }
  }
}
