import {
  CONTENT_LIST_MAX_PAGE,
  CONTENT_LIST_PAGE_SIZE,
  CONTENT_SEARCH_MAX_LENGTH,
  parseContentListPageSize,
} from '@/shared/constants/contentList';
import { parseContentBlockStatus } from '@/shared/constants/contentStatus';
import type { AdminContentListQuery } from '@/shared/types/adminApi';

export const ContentListParam = {
  Query: 'q',
  Status: 'status',
  Page: 'page',
  Size: 'size',
} as const;

export const CONTENT_LIST_PARAMS: readonly string[] = Object.values(ContentListParam);

export const DEFAULT_CONTENT_LIST_QUERY: AdminContentListQuery = { q: '', status: undefined, page: 1, pageSize: CONTENT_LIST_PAGE_SIZE };

const PAGE_PATTERN = /^\d{1,4}$/;

export function parseContentListQuery(search: string): AdminContentListQuery {
  const qs = new URLSearchParams(search || '');
  const q = (qs.get(ContentListParam.Query) ?? '').trim().slice(0, CONTENT_SEARCH_MAX_LENGTH);
  const status = parseContentBlockStatus(qs.get(ContentListParam.Status)) ?? undefined;
  const rawPage = qs.get(ContentListParam.Page)?.trim() ?? '';
  const page = PAGE_PATTERN.test(rawPage) ? Number(rawPage) : 1;
  const pageSize = parseContentListPageSize(qs.get(ContentListParam.Size));
  return { q, status, page: page >= 1 && page <= CONTENT_LIST_MAX_PAGE ? page : 1, pageSize };
}

function setOrDelete(qs: URLSearchParams, key: string, value: string | null): void {
  if (value === null) qs.delete(key);
  else qs.set(key, value);
}

export function applyContentListQuery(search: string, query: AdminContentListQuery): string {
  const qs = new URLSearchParams(search || '');
  const q = query.q.trim().slice(0, CONTENT_SEARCH_MAX_LENGTH);
  setOrDelete(qs, ContentListParam.Query, q === '' ? null : q);
  setOrDelete(qs, ContentListParam.Status, query.status ?? null);
  setOrDelete(qs, ContentListParam.Page, query.page > 1 ? String(query.page) : null);
  setOrDelete(qs, ContentListParam.Size, query.pageSize !== CONTENT_LIST_PAGE_SIZE ? String(query.pageSize) : null);
  const out = qs.toString();
  return out ? `?${out}` : '';
}

export function isCanonicalContentListSearch(search: string): boolean {
  const canonical = applyContentListQuery(search, parseContentListQuery(search));
  const current = new URLSearchParams(search || '').toString();
  return canonical === (current ? `?${current}` : '');
}

export function hasActiveContentListFilter(query: AdminContentListQuery): boolean {
  return query.q !== '' || query.status !== undefined;
}
