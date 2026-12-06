import { ContentType, requiresBlogId } from '../../../shared/constants/contentType.js';
import type { WidgetContentType } from '../../../shared/types/widget.js';
import type { HttpErrorKind } from '../../lib/http/httpClient.js';
import { logger } from '../../lib/logger.js';
import type {
  HrvArticle,
  HrvBlog,
  HrvContent,
  HrvCustomCollection,
  HrvPage,
  HrvProduct,
  HrvScriptTag,
  HrvShop,
  HrvUser,
} from '../types/api.js';
import { HARAVAN_HOST, haravanRequest } from './transport.js';

/**
 * Client Haravan Open API (Omni) cho code nghiệp vụ:
 *
 *   const omni = createOmniClient(accessToken);
 *   const r = await omni.products.get(id);   // r.data: HrvProduct — đã bóc khỏi `{ "product": … }`
 *
 * Không throw: luôn trả OmniResult. `hint` = thông điệp lỗi ngắn để ghép vào message trả client.
 */

export type OmniQuery = Record<string, string | number | boolean | null | undefined>;
type Id = string | number;

export interface OmniResult<T> {
  ok: boolean;
  status: number;
  /** Entity đã bóc envelope; null khi lỗi hoặc response thiếu key mong đợi. */
  data: T | null;
  /** JSON gốc — khi cần field ngoài envelope (vd. `{ error: false }` của script tag). */
  envelope: unknown;
  rawText: string;
  error: HttpErrorKind | 'invalid_input' | null;
  hint: string;
}

/** Encode id: id lấy từ request admin → chặn path traversal (`1/../../shop`) sang endpoint khác. */
const seg = (id: Id): string => encodeURIComponent(String(id).trim());

/** Bỏ tham số rỗng (undefined / null / ''). */
function withQuery(path: string, query?: OmniQuery): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `${path}?${s}` : path;
}

function errorHint(rawText: string, status: number, error: OmniResult<unknown>['error']): string {
  if (error) return error;
  return rawText.replace(/\s+/g, ' ').trim().slice(0, 400) || `http_${status}`;
}

function invalidInput<T>(hint: string): OmniResult<T> {
  return { ok: false, status: 0, data: null, envelope: null, rawText: '', error: 'invalid_input', hint };
}

/** Path (không `.json`) + key envelope của 1 nội dung có body_html. */
function contentResource(type: WidgetContentType, id: Id, blogId: Id | undefined): { path: string; key: string } {
  switch (type) {
    case ContentType.Page:
      return { path: `/web/pages/${seg(id)}`, key: 'page' };
    case ContentType.Article:
      return { path: `/web/blogs/${seg(blogId ?? '')}/articles/${seg(id)}`, key: 'article' };
    case ContentType.Product:
      return { path: `/com/products/${seg(id)}`, key: 'product' };
    default: {
      const unhandled: never = type;
      throw new Error(`Unsupported content type: ${String(unhandled)}`);
    }
  }
}

export function createOmniClient(accessToken: string) {
  /** Gọi Open API; `key` = tên field envelope chứa entity (null khi response không có entity, vd. DELETE). */
  async function call<T>(
    path: string,
    key: string | null,
    init: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: unknown } = {},
  ): Promise<OmniResult<T>> {
    const res = await haravanRequest<Record<string, unknown>>(HARAVAN_HOST.Api, path, {
      method: init.method ?? 'GET',
      accessToken,
      json: init.body,
    });
    if (res.status === 401) {
      logger.warn('omni unauthorized — access token hết hạn hoặc đã bị thu hồi', { path: path.split('?')[0] });
    }
    const envelope = res.data;
    const entity = key && envelope ? ((envelope[key] as T | undefined) ?? null) : null;
    return {
      ok: res.ok,
      status: res.status,
      data: res.ok ? entity : null,
      envelope,
      rawText: res.rawText,
      error: res.error,
      hint: res.ok ? '' : errorHint(res.rawText, res.status, res.error),
    };
  }

  const get = <T>(path: string, key: string) => call<T>(path, key);

  return {
    shop: {
      get: () => get<HrvShop>('/com/shop.json', 'shop'),
    },

    users: {
      list: (q?: OmniQuery) => get<HrvUser[]>(withQuery('/com/users.json', q), 'users'),
      get: (id: Id) => get<HrvUser>(`/com/users/${seg(id)}.json`, 'user'),
    },

    products: {
      list: (q?: OmniQuery) => get<HrvProduct[]>(withQuery('/com/products.json', q), 'products'),
      get: (id: Id) => get<HrvProduct>(`/com/products/${seg(id)}.json`, 'product'),
      count: (q?: OmniQuery) => get<number>(withQuery('/com/products/count.json', q), 'count'),
    },

    customCollections: {
      list: (q?: OmniQuery) =>
        get<HrvCustomCollection[]>(withQuery('/com/custom_collections.json', q), 'custom_collections'),
    },

    pages: {
      list: (q?: OmniQuery) => get<HrvPage[]>(withQuery('/web/pages.json', q), 'pages'),
      get: (id: Id) => get<HrvPage>(`/web/pages/${seg(id)}.json`, 'page'),
      count: (q?: OmniQuery) => get<number>(withQuery('/web/pages/count.json', q), 'count'),
    },

    blogs: {
      list: (q?: OmniQuery) => get<HrvBlog[]>(withQuery('/web/blogs.json', q), 'blogs'),
      get: (id: Id) => get<HrvBlog>(`/web/blogs/${seg(id)}.json`, 'blog'),
    },

    articles: {
      list: (blogId: Id, q?: OmniQuery) =>
        get<HrvArticle[]>(withQuery(`/web/blogs/${seg(blogId)}/articles.json`, q), 'articles'),
      get: (blogId: Id, id: Id) => get<HrvArticle>(`/web/blogs/${seg(blogId)}/articles/${seg(id)}.json`, 'article'),
      count: (blogId: Id, q?: OmniQuery) => get<number>(withQuery(`/web/blogs/${seg(blogId)}/articles/count.json`, q), 'count'),
    },

    scriptTags: {
      list: (q?: OmniQuery) => get<HrvScriptTag[]>(withQuery('/web/script_tags.json', q), 'script_tags'),
      create: (tag: Omit<HrvScriptTag, 'id'>) =>
        call<HrvScriptTag>('/web/script_tags.json', 'script_tag', { method: 'POST', body: { script_tag: tag } }),
      delete: (id: Id) => call<null>(`/web/script_tags/${seg(id)}.json`, null, { method: 'DELETE' }),
    },

    /**
     * Đọc / ghi 1 nội dung có body_html theo loại (trang, bài viết, sản phẩm).
     * `update` nhận NGUYÊN object đã đọc (kèm field đã sửa) — PUT thiếu field sẽ làm Haravan xoá field đó.
     */
    content: {
      get: (type: WidgetContentType, id: string, blogId?: string): Promise<OmniResult<HrvContent>> => {
        if (requiresBlogId(type) && !blogId) return Promise.resolve(invalidInput('blog_id_required'));
        const { path, key } = contentResource(type, id, blogId);
        return get<HrvContent>(`${path}.json`, key);
      },
      update: (
        type: WidgetContentType,
        id: string,
        blogId: string | undefined,
        entity: Partial<HrvContent>,
      ): Promise<OmniResult<HrvContent>> => {
        if (requiresBlogId(type) && !blogId) return Promise.resolve(invalidInput('blog_id_required'));
        const { path, key } = contentResource(type, id, blogId);
        return call<HrvContent>(`${path}.json`, key, { method: 'PUT', body: { [key]: entity } });
      },
    },
  };
}

export type OmniClient = ReturnType<typeof createOmniClient>;
