import { CONTENT_LIST_PAGE_SIZE, parseContentListPageSize } from '@/shared/constants/contentList';

const STORAGE_KEY = 'embedify.contentList.pageSize';

export function readStoredPageSize(storage: Pick<Storage, 'getItem'> | null = safeStorage()): number {
  try {
    return parseContentListPageSize(storage?.getItem(STORAGE_KEY));
  } catch {
    return CONTENT_LIST_PAGE_SIZE;
  }
}

export function storePageSize(size: number, storage: Pick<Storage, 'setItem'> | null = safeStorage()): void {
  try {
    storage?.setItem(STORAGE_KEY, String(parseContentListPageSize(size)));
  } catch {
    return;
  }
}

function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
