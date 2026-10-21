/** Loại nội dung Haravan mà widget gắn vào. Giá trị lưu trong DB (`content_type`) và trong payload embed. */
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
