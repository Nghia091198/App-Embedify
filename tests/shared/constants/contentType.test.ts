import { describe, expect, it } from 'vitest';
import {
  CONTENT_TYPES,
  ContentType,
  isContentType,
  parseContentType,
  requiresBlogId,
} from '@/shared/constants/contentType';
import { parseWidgetContentTypeFromSearch } from '@/client/lib/haravanAppLinkContext';

describe('ContentType', () => {
  it('giá trị lưu trong DB / payload embed không đổi', () => {
    expect(ContentType).toEqual({ Article: 'article', Page: 'page', Product: 'product' });
    expect([...CONTENT_TYPES].sort()).toEqual(['article', 'page', 'product']);
  });

  it('isContentType / parseContentType so khớp chính xác (chỉ bỏ khoảng trắng)', () => {
    expect(isContentType('article')).toBe(true);
    expect(isContentType('Article')).toBe(false);
    expect(isContentType(1)).toBe(false);
    expect(parseContentType(' page ')).toBe('page');
    expect(parseContentType('PAGE')).toBeNull();
    expect(parseContentType(undefined)).toBeNull();
  });

  it('chỉ bài viết cần blog_id', () => {
    expect(requiresBlogId(ContentType.Article)).toBe(true);
    expect(requiresBlogId(ContentType.Page)).toBe(false);
    expect(requiresBlogId(ContentType.Product)).toBe(false);
  });
});

describe('parseWidgetContentTypeFromSearch (link app Haravan)', () => {
  it('nhận bí danh từ URL', () => {
    expect(parseWidgetContentTypeFromSearch('?type=products')).toBe('product');
    expect(parseWidgetContentTypeFromSearch('?type=post')).toBe('article');
    expect(parseWidgetContentTypeFromSearch('?content_type=Pages')).toBe('page');
  });

  it('không trả về thuộc tính prototype khi key lạ (toString, __proto__)', () => {
    expect(parseWidgetContentTypeFromSearch('?type=toString')).toBeNull();
    expect(parseWidgetContentTypeFromSearch('?type=__proto__')).toBeNull();
    expect(parseWidgetContentTypeFromSearch('?type=constructor')).toBeNull();
  });
});
