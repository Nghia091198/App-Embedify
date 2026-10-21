import type { WidgetContentType } from '@/shared/types/widget.js';
import {
  buildHaravanAppLinkSearch,
  type HaravanSelectedContentForQuery,
} from './haravanAppLinkQuery.js';
import { parseHaravanAppLinkContext } from './haravanAppLinkContext.js';

export type AppView = 'content' | 'settings' | 'history' | 'about';

export const APP_VIEW_PARAM = 'view';

const CONTENT_POINTER_KEYS = [
  'product_id',
  'productId',
  'article_id',
  'articleId',
  'page_id',
  'pageId',
  'content_type',
  'contentType',
  'content_id',
  'contentId',
  'type',
  'id',
  'blog_id',
  'blogId',
] as const;

const WG_LAST_CONTENT_SEARCH = 'wg_last_content_search';

function stripContentPointerParams(qs: URLSearchParams): void {
  for (const key of CONTENT_POINTER_KEYS) {
    qs.delete(key);
  }
}

/** Đọc tab từ URL — mặc định `content` (Haravan deep link không cần `view`). */
export function parseAppViewFromSearch(search: string): AppView {
  const qs = new URLSearchParams(search || '');
  const raw = (qs.get(APP_VIEW_PARAM) || qs.get('tab') || '').trim().toLowerCase();
  if (raw === 'settings' || raw === 'history' || raw === 'about') return raw;
  return 'content';
}

export function rememberContentSearch(search: string): void {
  if (typeof sessionStorage === 'undefined') return;
  const s = search?.trim() || '';
  if (!s) return;
  if (parseHaravanAppLinkContext(s)) {
    sessionStorage.setItem(WG_LAST_CONTENT_SEARCH, s.startsWith('?') ? s : `?${s}`);
  }
}

export function peekRememberedContentSearch(): string | null {
  if (typeof sessionStorage === 'undefined') return null;
  const raw = sessionStorage.getItem(WG_LAST_CONTENT_SEARCH);
  if (!raw?.trim()) return null;
  return raw.startsWith('?') ? raw : `?${raw}`;
}

/**
 * Build query string cho tab app.
 * - `content`: giữ orgid/locale + pointer nội dung (product_id, …)
 * - `settings` | `history` | `about`: `view=…`, bỏ pointer nội dung
 */
export function buildAppViewSearch(
  currentSearch: string,
  view: AppView,
  content?: HaravanSelectedContentForQuery | { type: WidgetContentType; id?: string; blog_id?: string } | null,
): string {
  if (view === 'content') {
    const qs = new URLSearchParams((currentSearch || '').replace(/^\?/, ''));
    qs.delete(APP_VIEW_PARAM);
    qs.delete('tab');
    const base = qs.toString() ? `?${qs.toString()}` : '';
    return buildHaravanAppLinkSearch(base, content ?? null);
  }

  const qs = new URLSearchParams((currentSearch || '').replace(/^\?/, ''));
  stripContentPointerParams(qs);
  qs.delete(APP_VIEW_PARAM);
  qs.delete('tab');
  qs.set(APP_VIEW_PARAM, view);
  const out = qs.toString();
  return out ? `?${out}` : '';
}

export function replaceAppLocationSearch(search: string): void {
  if (typeof window === 'undefined') return;
  const next = search || '';
  if (next === window.location.search) return;
  const url = `${window.location.pathname}${next}${window.location.hash}`;
  window.history.replaceState(null, '', url);
}

export function navigateAppView(
  view: AppView,
  opts?: {
    fromSearch?: string;
    content?: HaravanSelectedContentForQuery | { type: WidgetContentType; id?: string; blog_id?: string } | null;
    rememberContentBeforeLeave?: boolean;
  },
): string {
  const from = opts?.fromSearch ?? (typeof window !== 'undefined' ? window.location.search : '');
  const currentView = parseAppViewFromSearch(from);

  if (opts?.rememberContentBeforeLeave !== false && currentView === 'content' && view !== 'content') {
    rememberContentSearch(from);
  }

  let base = from;
  if (view === 'content') {
    const remembered = peekRememberedContentSearch();
    if (remembered) base = remembered;
  }

  const next = buildAppViewSearch(base, view, view === 'content' ? opts?.content : null);
  replaceAppLocationSearch(next);
  return next;
}
