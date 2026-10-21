import { ContentType, requiresBlogId } from '@/shared/constants/contentType';
import type { WidgetContentType } from '@/shared/types/widget';

export interface HaravanSelectedContentForQuery {
  type: WidgetContentType;
  id: string;
  blog_id?: string;
}

/** Tên tham số id riêng theo loại — link app Haravan dùng các key này để mở đúng nội dung. */
function contentIdParam(type: WidgetContentType): 'product_id' | 'article_id' | 'page_id' {
  switch (type) {
    case ContentType.Product:
      return 'product_id';
    case ContentType.Article:
      return 'article_id';
    case ContentType.Page:
      return 'page_id';
    default: {
      const unhandled: never = type;
      return unhandled;
    }
  }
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
    qs.set(contentIdParam(next.type), id);
  }

  const blogId = next.blog_id?.trim();
  if (requiresBlogId(next.type) && blogId) {
    qs.set('blog_id', blogId);
  }

  const out = qs.toString();
  return out ? `?${out}` : '';
}
