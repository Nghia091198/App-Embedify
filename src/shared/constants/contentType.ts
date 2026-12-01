/** Loại nội dung Haravan mà widget gắn vào. Giá trị lưu trong DB (`content_type`) và trong payload embed. */
import type { ContentRef } from '../types/widget.js';

export const ContentType = {
  Article: 'article',
  Page: 'page',
  Product: 'product',
} as const;

export type ContentType = (typeof ContentType)[keyof typeof ContentType];

export const CONTENT_TYPES: readonly ContentType[] = Object.values(ContentType);

export function isContentType(value: unknown): value is ContentType {
  return typeof value === 'string' && (CONTENT_TYPES as readonly string[]).includes(value);
}

export function parseContentType(value: unknown): ContentType | null {
  const s = typeof value === 'string' ? value.trim() : '';
  return isContentType(s) ? s : null;
}

/** Bài viết Haravan nằm trong blog → mọi API đọc/ghi cần thêm `blog_id`. */
export function requiresBlogId(type: ContentType): boolean {
  return type === ContentType.Article;
}

/** Thiếu `blogId` cho loại nội dung bắt buộc phải có. */
export function isMissingBlogId(ref: ContentRef): boolean {
  return requiresBlogId(ref.type) && !ref.blogId;
}

/**
 * Nội dung biên tập (bài viết, trang): merchant soạn trong CMS Haravan, có thể bị xoá/làm rỗng độc lập với app
 * → cần kiểm tra block mồ côi, có ảnh đại diện riêng. Sản phẩm thì không.
 */
export function isEditorialContent(type: ContentType): boolean {
  switch (type) {
    case ContentType.Article:
    case ContentType.Page:
      return true;
    case ContentType.Product:
      return false;
    default: {
      const unhandled: never = type;
      return unhandled;
    }
  }
}

/** Nhãn tiếng Việt hiển thị cho merchant. */
export function contentTypeLabel(type: ContentType): string {
  switch (type) {
    case ContentType.Article:
      return 'Bài viết';
    case ContentType.Page:
      return 'Trang';
    case ContentType.Product:
      return 'Sản phẩm';
    default: {
      const unhandled: never = type;
      return unhandled;
    }
  }
}
