import { ContentType, isContentType, requiresBlogId } from '@/shared/constants/contentType';
import type { WidgetContentType } from '@/shared/types/widget';

export interface HaravanAppLinkContext {
  type: WidgetContentType;
  id: string;
  blog_id?: string;
}

function decodeSafe(v: string): string {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

function looksLikeTemplateVar(v: string): boolean {
  return /\{\{\s*[\w.]+\s*}}/i.test(v);
}

function extractEmbeddedId(v: string): string {
  const m = v.match(/[?&](?:id|content_id|product_id|article_id|page_id)=([^&#]+)/i);
  if (!m) return '';
  const raw = decodeSafe(m[1]).trim();
  if (!raw || looksLikeTemplateVar(raw)) return '';
  return raw;
}

function normalizeParamValue(v: string): string {
  const raw = v.trim();
  if (!raw) return '';
  if (looksLikeTemplateVar(raw)) return extractEmbeddedId(raw);
  return raw;
}

function pickParam(qs: URLSearchParams, keys: string[]): string {
  for (const k of keys) {
    const all = qs.getAll(k);
    for (const item of all) {
      const normalized = normalizeParamValue(item);
      if (normalized) return normalized;
    }
  }
  return '';
}

/** Bí danh loại nội dung xuất hiện trong link app từ admin Haravan. */
const CONTENT_TYPE_ALIASES = new Map<string, WidgetContentType>([
  ['products', ContentType.Product],
  ['articles', ContentType.Article],
  ['post', ContentType.Article],
  ['blog', ContentType.Article],
  ['pages', ContentType.Page],
  ['content', ContentType.Page],
]);

function parseType(raw: string): WidgetContentType | null {
  const s = raw.trim().toLowerCase();
  if (isContentType(s)) return s;
  return CONTENT_TYPE_ALIASES.get(s) ?? null;
}

/** Chỉ đọc loại nội dung từ query (không cần id) — sync tab Bài viết / Trang / Sản phẩm. */
export function parseWidgetContentTypeFromSearch(search: string): WidgetContentType | null {
  const qs = new URLSearchParams(search || '');
  const typeRaw = pickParam(qs, ['content_type', 'contentType', 'type']);
  return parseType(typeRaw);
}

export function parseHaravanAppLinkContext(search: string): HaravanAppLinkContext | null {
  const qs = new URLSearchParams(search || '');
  const fallbackId = pickParam(qs, ['content_id', 'contentId', 'id']);

  const byProduct = pickParam(qs, ['product_id', 'productId']);
  if (byProduct) return { type: ContentType.Product, id: byProduct };
  if ((qs.has('product_id') || qs.has('productId')) && fallbackId) {
    return { type: ContentType.Product, id: fallbackId };
  }

  const byArticle = pickParam(qs, ['article_id', 'articleId']);
  if (byArticle) {
    const blogId = pickParam(qs, ['blog_id', 'blogId']);
    return blogId ? { type: ContentType.Article, id: byArticle, blog_id: blogId } : { type: ContentType.Article, id: byArticle };
  }
  if ((qs.has('article_id') || qs.has('articleId')) && fallbackId) {
    const blogId = pickParam(qs, ['blog_id', 'blogId']);
    return blogId ? { type: ContentType.Article, id: fallbackId, blog_id: blogId } : { type: ContentType.Article, id: fallbackId };
  }

  const byPage = pickParam(qs, ['page_id', 'pageId']);
  if (byPage) return { type: ContentType.Page, id: byPage };
  if ((qs.has('page_id') || qs.has('pageId')) && fallbackId) {
    return { type: ContentType.Page, id: fallbackId };
  }

  const typeRaw = pickParam(qs, ['content_type', 'contentType', 'type']);
  const idRaw = fallbackId;
  const type = parseType(typeRaw);
  if (!type || !idRaw) return null;

  if (requiresBlogId(type)) {
    const blogId = pickParam(qs, ['blog_id', 'blogId']);
    return blogId ? { type, id: idRaw, blog_id: blogId } : { type, id: idRaw };
  }

  return { type, id: idRaw };
}
