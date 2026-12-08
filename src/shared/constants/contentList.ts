export const CONTENT_LIST_PAGE_SIZES = [20, 50, 100] as const;
export const CONTENT_LIST_PAGE_SIZE: number = CONTENT_LIST_PAGE_SIZES[0];

export function parseContentListPageSize(value: unknown): number {
  const size = Number(value);
  return CONTENT_LIST_PAGE_SIZES.find((allowed) => allowed === size) ?? CONTENT_LIST_PAGE_SIZE;
}
export const CONTENT_LIST_MAX_PAGE = 9999;
export const CONTENT_SEARCH_MAX_LENGTH = 200;
export const CONTENT_SCAN_BATCH_SIZE = 50;
export const CONTENT_SCAN_MAX_API_PAGES = 200;
export const CONFIGURED_SEARCH_MAX_KEYS = 200;
