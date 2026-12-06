import { CONTENT_SCAN_BATCH_SIZE, CONTENT_SCAN_MAX_API_PAGES } from '../../../shared/constants/contentList.js';

export interface ContentScanInput {
  accessToken: string;
  page: number;
  limit: number;
  q: string;
  excludeIds?: ReadonlySet<string>;
}

export interface ScanBatch<T> {
  items: T[];
  rawCount: number;
}

export interface ScanForPageInput<T> {
  fetchBatch: (apiPage: number) => Promise<ScanBatch<T>>;
  accept: (item: T) => boolean;
  page: number;
  limit: number;
}

export interface ScanForPageResult<T> {
  items: T[];
  has_more: boolean;
  truncated: boolean;
  scanned: number;
}

export async function scanForPage<T>({ fetchBatch, accept, page, limit }: ScanForPageInput<T>): Promise<ScanForPageResult<T>> {
  const start = (page - 1) * limit;
  const matches: T[] = [];
  let scanned = 0;
  let enough = false;
  let exhausted = false;
  for (let apiPage = 1; apiPage <= CONTENT_SCAN_MAX_API_PAGES && !enough && !exhausted; apiPage += 1) {
    const batch = await fetchBatch(apiPage);
    scanned += batch.rawCount;
    for (const item of batch.items) if (accept(item)) matches.push(item);
    enough = matches.length > start + limit;
    exhausted = batch.rawCount < CONTENT_SCAN_BATCH_SIZE;
  }
  return {
    items: matches.slice(start, start + limit),
    has_more: enough,
    truncated: !enough && !exhausted,
    scanned,
  };
}
