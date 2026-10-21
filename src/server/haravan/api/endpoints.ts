import type { WidgetContentType } from '../../../shared/types/widget.js';

/**
 * Registry DUY NHẤT cho path Haravan Open API (Omni). Không viết tay `/com/...`, `/web/...` ở nơi khác.
 *
 * Mọi id đều được encode — id thường lấy từ query/body của request admin,
 * encode để chặn path traversal (vd. `1/../../shop`) sang endpoint khác.
 */

export type OmniQuery = Record<string, string | number | boolean | null | undefined>;

const seg = (v: string | number): string => encodeURIComponent(String(v).trim());

export function withQuery(path: string, query?: OmniQuery): string {
  if (!query) return path;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === '') continue;
    qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `${path}?${s}` : path;
}

/** Base path (không có `.json`) của 1 nội dung theo loại — dùng cho cả resource lẫn metafields. */
export function contentBasePath(type: WidgetContentType, id: string | number, blogId?: string | number): string {
  switch (type) {
    case 'page':
      return `/web/pages/${seg(id)}`;
    case 'article':
      // Giữ hành vi cũ của metafield: thiếu blog_id → '0' (Haravan trả 404).
      return `/web/blogs/${seg(blogId ?? '0')}/articles/${seg(id)}`;
    case 'product':
      return `/com/products/${seg(id)}`;
    default: {
      const never: never = type;
      throw new Error(`Unsupported content type: ${String(never)}`);
    }
  }
}

export const OmniEndpoints = {
  shop: () => '/com/shop.json',

  users: (q?: OmniQuery) => withQuery('/com/users.json', q),
  user: (id: string | number) => `/com/users/${seg(id)}.json`,

  products: (q?: OmniQuery) => withQuery('/com/products.json', q),
  product: (id: string | number) => `/com/products/${seg(id)}.json`,

  customCollections: (q?: OmniQuery) => withQuery('/com/custom_collections.json', q),

  pages: (q?: OmniQuery) => withQuery('/web/pages.json', q),
  page: (id: string | number) => `/web/pages/${seg(id)}.json`,

  blogs: (q?: OmniQuery) => withQuery('/web/blogs.json', q),
  blog: (id: string | number) => `/web/blogs/${seg(id)}.json`,
  articles: (blogId: string | number, q?: OmniQuery) => withQuery(`/web/blogs/${seg(blogId)}/articles.json`, q),
  article: (blogId: string | number, id: string | number) => `/web/blogs/${seg(blogId)}/articles/${seg(id)}.json`,

  scriptTags: (q?: OmniQuery) => withQuery('/web/script_tags.json', q),
  scriptTag: (id: string | number) => `/web/script_tags/${seg(id)}.json`,

  content: (type: WidgetContentType, id: string | number, blogId?: string | number) =>
    `${contentBasePath(type, id, blogId)}.json`,
  metafields: (type: WidgetContentType, id: string | number, blogId?: string | number) =>
    `${contentBasePath(type, id, blogId)}/metafields.json`,
  metafield: (type: WidgetContentType, id: string | number, blogId: string | number | undefined, mfId: string | number) =>
    `${contentBasePath(type, id, blogId)}/metafields/${seg(mfId)}.json`,
} as const;
