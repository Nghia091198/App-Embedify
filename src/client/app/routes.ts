import { CONTENT_LIST_PARAMS } from '@/client/app/contentListQuery';
import { HISTORY_PARAMS } from '@/client/app/historyQuery';
import { ContentType, contentTypeLabel } from '@/shared/constants/contentType';
import {
  parseHaravanAppLinkContext,
  parseWidgetContentTypeFromSearch,
} from '@/client/lib/haravanAppLinkContext';

export const AppRoute = {
  Root: '/',
  Dashboard: '/dashboard',
  DashboardEvents: '/dashboard/events',
  Content: '/content',
  ContentList: '/content/:type',
  ContentArticle: '/content/articles/:blogId/:articleId',
  ContentPage: '/content/pages/:pageId',
  ContentProduct: '/content/products/:productId',
  History: '/history',
  Settings: '/settings',
  SettingsSection: '/settings/:tab',
  About: '/about',
  FoxTheme: '/fox-theme',
  Plan: '/plan',
} as const;

export type AppRoute = (typeof AppRoute)[keyof typeof AppRoute];

export const ContentSlug = {
  Article: 'articles',
  Page: 'pages',
  Product: 'products',
} as const;

export type ContentSlug = (typeof ContentSlug)[keyof typeof ContentSlug];

export const SettingsSection = {
  Appearance: 'appearance',
  ProductCard: 'product-card',
  Contact: 'contact',
  Theme: 'theme',
  Advanced: 'advanced',
} as const;

export type SettingsSection = (typeof SettingsSection)[keyof typeof SettingsSection];

export const DEFAULT_SETTINGS_SECTION: SettingsSection = SettingsSection.Appearance;
export const DEFAULT_CONTENT_TYPE: ContentType = ContentType.Article;
export const BLOCK_QUERY_PARAM = 'block';

const LEGACY_VIEW_PARAM = 'view';
const LEGACY_TAB_PARAM = 'tab';

const LEGACY_CONTENT_POINTER_PARAMS: readonly string[] = [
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
];

const BLOCK_NUMBER_PATTERN = /^\d{1,3}$/;

const LegacyView = {
  Content: 'content',
  History: 'history',
  Settings: 'settings',
  About: 'about',
} as const;

type LegacyView = (typeof LegacyView)[keyof typeof LegacyView];

export interface ContentTarget {
  type: ContentType;
  id: string;
  blogId?: string;
}

export interface ContentEditorState {
  title?: string;
  handle?: string;
  blogHandle?: string;
  thumbnail?: string | null;
}

export interface RedirectTarget {
  pathname: string;
  search: string;
}

export interface Breadcrumb {
  label: string;
  to?: string;
}

function fillPath(route: string, params: Record<string, string>): string {
  return route.replace(/:([A-Za-z]+)/g, (_match, name: string) => {
    const value = params[name];
    if (value == null || value.trim() === '') throw new Error(`Thiếu tham số route "${name}" cho ${route}`);
    return encodeURIComponent(value.trim());
  });
}

export function contentSlugOf(type: ContentType): ContentSlug {
  switch (type) {
    case ContentType.Article:
      return ContentSlug.Article;
    case ContentType.Page:
      return ContentSlug.Page;
    case ContentType.Product:
      return ContentSlug.Product;
    default: {
      const unhandled: never = type;
      return unhandled;
    }
  }
}

export function parseContentSlug(value: unknown): ContentType | null {
  switch (value) {
    case ContentSlug.Article:
      return ContentType.Article;
    case ContentSlug.Page:
      return ContentType.Page;
    case ContentSlug.Product:
      return ContentType.Product;
    default:
      return null;
  }
}

export function parseSettingsSection(value: unknown): SettingsSection | null {
  switch (value) {
    case SettingsSection.Appearance:
    case SettingsSection.ProductCard:
    case SettingsSection.Contact:
    case SettingsSection.Theme:
    case SettingsSection.Advanced:
      return value;
    default:
      return null;
  }
}

export function settingsSectionLabel(section: SettingsSection): string {
  switch (section) {
    case SettingsSection.Appearance:
      return 'Giao diện';
    case SettingsSection.ProductCard:
      return 'Thẻ sản phẩm';
    case SettingsSection.Contact:
      return 'Mua hàng & liên hệ';
    case SettingsSection.Theme:
      return 'Theme & giỏ hàng';
    case SettingsSection.Advanced:
      return 'Nâng cao';
    default: {
      const unhandled: never = section;
      return unhandled;
    }
  }
}

export function contentListPath(type: ContentType): string {
  return fillPath(AppRoute.ContentList, { type: contentSlugOf(type) });
}

export function contentEditorPath({ type, id, blogId }: ContentTarget): string {
  switch (type) {
    case ContentType.Article:
      return blogId != null && blogId.trim() !== ''
        ? fillPath(AppRoute.ContentArticle, { blogId, articleId: id })
        : contentListPath(type);
    case ContentType.Page:
      return fillPath(AppRoute.ContentPage, { pageId: id });
    case ContentType.Product:
      return fillPath(AppRoute.ContentProduct, { productId: id });
    default: {
      const unhandled: never = type;
      return unhandled;
    }
  }
}

function nonEmpty(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed === '' ? null : trimmed;
}

export function parseEditorParams(
  type: ContentType,
  params: Readonly<Record<string, string | undefined>>,
): ContentTarget | null {
  switch (type) {
    case ContentType.Article: {
      const id = nonEmpty(params.articleId);
      const blogId = nonEmpty(params.blogId);
      return id && blogId ? { type, id, blogId } : null;
    }
    case ContentType.Page: {
      const id = nonEmpty(params.pageId);
      return id ? { type, id } : null;
    }
    case ContentType.Product: {
      const id = nonEmpty(params.productId);
      return id ? { type, id } : null;
    }
    default: {
      const unhandled: never = type;
      return unhandled;
    }
  }
}

export function parseContentEditorState(value: unknown): ContentEditorState {
  if (typeof value !== 'object' || value === null) return {};
  const record = value as Record<string, unknown>;
  const state: ContentEditorState = {};
  if (typeof record.title === 'string') state.title = record.title;
  if (typeof record.handle === 'string') state.handle = record.handle;
  if (typeof record.blogHandle === 'string') state.blogHandle = record.blogHandle;
  if (typeof record.thumbnail === 'string' || record.thumbnail === null) state.thumbnail = record.thumbnail;
  return state;
}

export function settingsPath(section: SettingsSection = DEFAULT_SETTINGS_SECTION): string {
  return fillPath(AppRoute.SettingsSection, { tab: section });
}

function pathSegments(pathname: string): string[] {
  return pathname.split('/').filter(Boolean);
}

const CONTENT_SEGMENT = AppRoute.Content.slice(1);
const CONTENT_EDITOR_MIN_SEGMENTS = 3;

export function isContentListPath(pathname: string): boolean {
  const segments = pathSegments(pathname);
  return segments.length === 2 && segments[0] === CONTENT_SEGMENT && parseContentSlug(segments[1]) !== null;
}

export function isContentEditorPath(pathname: string): boolean {
  const segments = pathSegments(pathname);
  return segments.length >= CONTENT_EDITOR_MIN_SEGMENTS && segments[0] === CONTENT_SEGMENT && parseContentSlug(segments[1]) !== null;
}

export function isPathUnder(pathname: string, route: AppRoute): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

export function parseBlockNumber(search: string): number | null {
  const raw = new URLSearchParams(search || '').get(BLOCK_QUERY_PARAM)?.trim() ?? '';
  if (!BLOCK_NUMBER_PATTERN.test(raw)) return null;
  const value = Number(raw);
  return value >= 1 ? value : null;
}

export function normalizeBlockNumber(requested: number | null, blockCount: number): number | null {
  if (blockCount <= 0) return null;
  return requested != null && requested >= 1 && requested <= blockCount ? requested : 1;
}

export function applyBlockParam(search: string, blockNumber: number | null): string {
  const qs = new URLSearchParams(search || '');
  if (blockNumber == null) qs.delete(BLOCK_QUERY_PARAM);
  else qs.set(BLOCK_QUERY_PARAM, String(blockNumber));
  return toSearchString(qs);
}

function toSearchString(qs: URLSearchParams): string {
  const out = qs.toString();
  return out ? `?${out}` : '';
}

export function carryHaravanSearch(search: string): string {
  const qs = new URLSearchParams(search || '');
  for (const key of LEGACY_CONTENT_POINTER_PARAMS) qs.delete(key);
  for (const key of CONTENT_LIST_PARAMS) qs.delete(key);
  for (const key of HISTORY_PARAMS) qs.delete(key);
  qs.delete(LEGACY_VIEW_PARAM);
  qs.delete(LEGACY_TAB_PARAM);
  qs.delete(BLOCK_QUERY_PARAM);
  return toSearchString(qs);
}

function parseLegacyView(search: string): LegacyView | null {
  const qs = new URLSearchParams(search || '');
  const raw = (qs.get(LEGACY_VIEW_PARAM) || qs.get(LEGACY_TAB_PARAM) || '').trim().toLowerCase();
  switch (raw) {
    case LegacyView.Content:
    case LegacyView.History:
    case LegacyView.Settings:
    case LegacyView.About:
      return raw;
    default:
      return null;
  }
}

export function resolveLegacyHaravanLink(search: string): RedirectTarget {
  const carried = carryHaravanSearch(search);
  const view = parseLegacyView(search);

  switch (view) {
    case LegacyView.History:
      return { pathname: AppRoute.History, search: carried };
    case LegacyView.Settings:
      return { pathname: settingsPath(), search: carried };
    case LegacyView.About:
      return { pathname: AppRoute.About, search: carried };
    case LegacyView.Content:
    case null:
      break;
    default: {
      const unhandled: never = view;
      return unhandled;
    }
  }

  const context = parseHaravanAppLinkContext(search);
  if (context) {
    return {
      pathname: contentEditorPath({ type: context.type, id: context.id, blogId: context.blog_id }),
      search: carried,
    };
  }

  const type = parseWidgetContentTypeFromSearch(search);
  if (type) return { pathname: contentListPath(type), search: carried };
  if (view === LegacyView.Content) return { pathname: contentListPath(DEFAULT_CONTENT_TYPE), search: carried };
  return { pathname: AppRoute.Dashboard, search: carried };
}

function secondSegment(pathname: string, route: AppRoute): string {
  return pathname.slice(route.length + 1).split('/')[0] ?? '';
}

export function breadcrumbsOf(pathname: string): Breadcrumb[] {
  if (pathname === AppRoute.DashboardEvents) {
    return [{ label: 'Tổng quan', to: AppRoute.Dashboard }, { label: 'Sự kiện chi tiết' }];
  }
  if (isPathUnder(pathname, AppRoute.Dashboard)) return [{ label: 'Tổng quan' }];
  if (isPathUnder(pathname, AppRoute.History)) return [{ label: 'Lịch sử' }];
  if (isPathUnder(pathname, AppRoute.About)) return [{ label: 'Về Embedify' }];
  if (isPathUnder(pathname, AppRoute.FoxTheme)) return [{ label: 'FOX Theme' }];
  if (isPathUnder(pathname, AppRoute.Plan)) return [{ label: 'Tài khoản' }, { label: 'Gói dịch vụ' }];
  if (isPathUnder(pathname, AppRoute.Content)) {
    const type = parseContentSlug(secondSegment(pathname, AppRoute.Content));
    return type
      ? [{ label: 'Nội dung', to: contentListPath(type) }, { label: contentTypeLabel(type) }]
      : [{ label: 'Nội dung' }];
  }
  if (isPathUnder(pathname, AppRoute.Settings)) {
    const section = parseSettingsSection(secondSegment(pathname, AppRoute.Settings));
    return section ? [{ label: 'Cấu hình' }, { label: settingsSectionLabel(section) }] : [{ label: 'Cấu hình' }];
  }
  return [];
}
