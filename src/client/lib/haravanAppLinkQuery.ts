import type { WidgetContentType } from '@/shared/types/widget';

export interface HaravanSelectedContentForQuery {
  type: WidgetContentType;
  id: string;
  blog_id?: string;
}

export function buildHaravanAppLinkSearch(
  currentSearch: string,
  next: HaravanSelectedContentForQuery | { type: WidgetContentType; id?: string; blog_id?: string } | null,
): string {
  const qs = new URLSearchParams(currentSearch || '');

  qs.delete('view');
  qs.delete('tab');

  // Remove all content pointer keys first; keep unrelated params (orgid, locale, ...)
  for (const key of [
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
  ]) {
    qs.delete(key);
  }

  if (!next) {
    const out = qs.toString();
    return out ? `?${out}` : '';
  }

  qs.set('type', next.type);
  qs.set('content_type', next.type);

  const id = next.id?.trim();
  if (id) {
    qs.set('id', id);
    qs.set('content_id', id);
    if (next.type === 'product') qs.set('product_id', id);
    if (next.type === 'article') qs.set('article_id', id);
    if (next.type === 'page') qs.set('page_id', id);
  }

  if (next.type === 'article' && next.blog_id?.trim()) {
    qs.set('blog_id', next.blog_id.trim());
  }

  const out = qs.toString();
  return out ? `?${out}` : '';
}
