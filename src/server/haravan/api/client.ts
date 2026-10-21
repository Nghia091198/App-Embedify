import type { WidgetContentType } from '../../../shared/types/widget.js';
import { requiresBlogId } from '../../../shared/constants/contentType.js';
import { haravanJson } from './transport.js';
import type { HttpErrorKind } from '../../lib/http/httpClient.js';
import { logger } from '../../lib/logger.js';
import { OmniEndpoints as E, type OmniQuery } from './endpoints.js';
import type {
  HrvArticle,
  HrvBlog,
  HrvContent,
  HrvCustomCollection,
  HrvMetafield,
  HrvPage,
  HrvProduct,
  HrvScriptTag,
  HrvShop,
  HrvUser,
} from '../types/api.js';

/**
 * Điểm gọi DUY NHẤT tới Haravan Open API (Omni) cho mọi module nghiệp vụ.
 *
 *   const omni = createOmniClient(accessToken);
 *   const r = await omni.products.get(id);      // r.data: HrvProduct (đã bóc khỏi `{ product: … }`)
 *   const c = await omni.content.get('article', id, blogId);
 *
 * - Token gắn 1 lần; header (Authorization, Content-Type, Accept) do haravanClient đặt — không set ở đây.
 * - Timeout / retry / log / thống kê do httpClient bên dưới đảm nhiệm.
 * - Không throw: luôn trả OmniResult, `hint` là thông điệp lỗi ngắn để ghép vào message trả client.
 */

export type OmniErrorKind = HttpErrorKind | 'invalid_input';

export interface OmniResult<T> {
  ok: boolean;
  status: number;
  /** Entity đã bóc envelope; null khi lỗi hoặc response không có key mong đợi. */
  data: T | null;
  /** Toàn bộ JSON gốc (khi cần đọc field ngoài envelope, vd. `{ error: false }`). */
  envelope: unknown;
  rawText: string;
  error: OmniErrorKind | null;
  hint: string;
}

export interface OmniClientOptions {
  /** Gọi khi Haravan trả 401 (token hết hạn / bị thu hồi). */
  onUnauthorized?: (path: string) => void;
}

const CONTENT_KEY: Record<WidgetContentType, 'page' | 'article' | 'product'> = {
  page: 'page',
  article: 'article',
  product: 'product',
};

function errorHint(rawText: string, status: number, error: OmniErrorKind | null): string {
  if (error) return error;
  const t = rawText.replace(/\s+/g, ' ').trim().slice(0, 400);
  return t || `http_${status}`;
}

function invalid<T>(hint: string): OmniResult<T> {
  return { ok: false, status: 0, data: null, envelope: null, rawText: '', error: 'invalid_input', hint };
}

export function createOmniClient(accessToken: string, options: OmniClientOptions = {}) {
  async function call<T>(
    path: string,
    key: string | null,
    init?: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: unknown },
  ): Promise<OmniResult<T>> {
    const res = await haravanJson<Record<string, unknown>>(path, accessToken, {
      method: init?.method ?? 'GET',
      ...(init?.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
    });
    if (res.status === 401) {
      logger.warn('omni unauthorized — access token hết hạn hoặc đã bị thu hồi', { path: path.split('?')[0] });
      options.onUnauthorized?.(path);
    }
    const raw = (res.data ?? null) as Record<string, unknown> | null;
    const picked = key && raw ? ((raw[key] as T | undefined) ?? null) : null;
    return {
      ok: res.ok,
      status: res.status,
      data: res.ok ? picked : null,
      envelope: raw,
      rawText: res.rawText,
      error: res.error,
      hint: res.ok ? '' : errorHint(res.rawText, res.status, res.error),
    };
  }

  const get = <T>(path: string, key: string) => call<T>(path, key);

  return {
    shop: {
      get: () => get<HrvShop>(E.shop(), 'shop'),
    },

    users: {
      list: (q?: OmniQuery) => get<HrvUser[]>(E.users(q), 'users'),
      get: (id: string | number) => get<HrvUser>(E.user(id), 'user'),
    },

    products: {
      list: (q?: OmniQuery) => get<HrvProduct[]>(E.products(q), 'products'),
      get: (id: string | number) => get<HrvProduct>(E.product(id), 'product'),
      update: (id: string | number, product: Partial<HrvProduct>) =>
        call<HrvProduct>(E.product(id), 'product', { method: 'PUT', body: { product } }),
    },

    customCollections: {
      list: (q?: OmniQuery) => get<HrvCustomCollection[]>(E.customCollections(q), 'custom_collections'),
    },

    pages: {
      list: (q?: OmniQuery) => get<HrvPage[]>(E.pages(q), 'pages'),
      get: (id: string | number) => get<HrvPage>(E.page(id), 'page'),
      update: (id: string | number, page: Partial<HrvPage>) =>
        call<HrvPage>(E.page(id), 'page', { method: 'PUT', body: { page } }),
    },

    blogs: {
      list: (q?: OmniQuery) => get<HrvBlog[]>(E.blogs(q), 'blogs'),
      get: (id: string | number) => get<HrvBlog>(E.blog(id), 'blog'),
    },

    articles: {
      list: (blogId: string | number, q?: OmniQuery) => get<HrvArticle[]>(E.articles(blogId, q), 'articles'),
      get: (blogId: string | number, id: string | number) => get<HrvArticle>(E.article(blogId, id), 'article'),
      update: (blogId: string | number, id: string | number, article: Partial<HrvArticle>) =>
        call<HrvArticle>(E.article(blogId, id), 'article', { method: 'PUT', body: { article } }),
    },

    scriptTags: {
      list: (q?: OmniQuery) => get<HrvScriptTag[]>(E.scriptTags(q), 'script_tags'),
      create: (tag: Omit<HrvScriptTag, 'id'>) =>
        call<HrvScriptTag>(E.scriptTags(), 'script_tag', { method: 'POST', body: { script_tag: tag } }),
      delete: (id: string | number) => call<null>(E.scriptTag(id), null, { method: 'DELETE' }),
    },

    metafields: {
      list: (type: WidgetContentType, id: string, blogId?: string) =>
        get<HrvMetafield[]>(E.metafields(type, id, blogId), 'metafields'),
      create: (type: WidgetContentType, id: string, blogId: string | undefined, metafield: HrvMetafield) =>
        call<HrvMetafield>(E.metafields(type, id, blogId), 'metafield', { method: 'POST', body: { metafield } }),
      update: (
        type: WidgetContentType,
        id: string,
        blogId: string | undefined,
        mfId: number,
        metafield: Partial<HrvMetafield>,
      ) =>
        call<HrvMetafield>(E.metafield(type, id, blogId, mfId), 'metafield', {
          method: 'PUT',
          body: { metafield: { id: mfId, ...metafield } },
        }),
      delete: (type: WidgetContentType, id: string, blogId: string | undefined, mfId: number) =>
        call<null>(E.metafield(type, id, blogId, mfId), null, { method: 'DELETE' }),
    },

    /**
     * Đọc / ghi 1 nội dung có body_html theo loại — thay cho các khối if (type === 'page') … lặp lại.
     * `update` nhận NGUYÊN object đã đọc (kèm field đã sửa) để PUT không làm mất field khác.
     */
    content: {
      get: (type: WidgetContentType, id: string, blogId?: string): Promise<OmniResult<HrvContent>> => {
        if (requiresBlogId(type) && !blogId) return Promise.resolve(invalid('blog_id_required'));
        return get<HrvContent>(E.content(type, id, blogId), CONTENT_KEY[type]);
      },
      update: (
        type: WidgetContentType,
        id: string,
        blogId: string | undefined,
        entity: Partial<HrvContent>,
      ): Promise<OmniResult<HrvContent>> => {
        if (requiresBlogId(type) && !blogId) return Promise.resolve(invalid('blog_id_required'));
        const key = CONTENT_KEY[type];
        return call<HrvContent>(E.content(type, id, blogId), key, { method: 'PUT', body: { [key]: entity } });
      },
    },
  };
}

export type OmniClient = ReturnType<typeof createOmniClient>;
