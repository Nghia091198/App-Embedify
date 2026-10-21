import type { AdminContentListItem, AdminContentsResponse } from '../../../shared/types/widget.js';
import { createOmniClient } from '../api/client.js';
import type { HrvArticle } from '../types/index.js';
import { pickListImage } from './productSnapshot.js';

/** Trang & bài viết Haravan cho màn chọn nội dung và màn soạn block. */

const PAGE_SEARCH_BATCH_SIZE = 50;
const PAGE_SEARCH_MAX_API_PAGES = 100;
const MAX_PER_REQUEST = 250;

async function fetchPagesBatch(
  accessToken: string,
  page: number,
  limit: number,
): Promise<{ items: AdminContentListItem[]; rawCount: number }> {
  const r = await createOmniClient(accessToken).pages.list({ page, limit, published_status: 'any' });
  const pages = r.ok && r.data ? r.data : [];
  return {
    items: pages.map((p) => ({
      id: String(p.id),
      title: String(p.title ?? ''),
      handle: String(p.handle ?? ''),
      thumbnail: pickListImage(p) ?? undefined,
    })),
    rawCount: pages.length,
  };
}

/** Như listProductsPage: có từ khoá → quét các trang Haravan rồi lọc theo title/handle. */
export async function listPagesContent(
  accessToken: string,
  page: number,
  limit: number,
  q: string,
): Promise<AdminContentsResponse> {
  const query = q.trim().toLowerCase();

  if (!query) {
    const { items, rawCount } = await fetchPagesBatch(accessToken, page, limit);
    return { items, page, page_size: limit, has_more: rawCount >= limit };
  }

  const matches: AdminContentListItem[] = [];
  for (let apiPage = 1; apiPage <= PAGE_SEARCH_MAX_API_PAGES; apiPage += 1) {
    const { items, rawCount } = await fetchPagesBatch(accessToken, apiPage, PAGE_SEARCH_BATCH_SIZE);
    if (rawCount === 0) break;
    for (const it of items) {
      if (it.title.toLowerCase().includes(query) || it.handle.toLowerCase().includes(query)) matches.push(it);
    }
    if (rawCount < PAGE_SEARCH_BATCH_SIZE) break;
  }
  const start = (page - 1) * limit;
  return {
    items: matches.slice(start, start + limit),
    page,
    page_size: limit,
    has_more: matches.length > start + limit,
  };
}

type ArticleWithBlog = HrvArticle & { blog_id: string; blog_handle: string };

/**
 * Bài viết của MỌI blog gộp lại, mới cập nhật trước.
 * Haravan không có API liệt kê bài viết xuyên blog → lấy từng blog (tối đa 250 bài / blog).
 */
export async function listArticlesAggregated(
  accessToken: string,
  page: number,
  limit: number,
  q: string,
): Promise<AdminContentsResponse> {
  const omni = createOmniClient(accessToken);
  const blogs = await omni.blogs.list({ limit: MAX_PER_REQUEST });
  if (!blogs.ok || !blogs.data) return { items: [], page, page_size: limit, has_more: false };

  const all: ArticleWithBlog[] = [];
  for (const blog of blogs.data) {
    const r = await omni.articles.list(blog.id, { limit: MAX_PER_REQUEST, page: 1, published_status: 'any' });
    for (const a of r.ok && r.data ? r.data : []) {
      all.push({ ...a, blog_id: String(blog.id), blog_handle: String(blog.handle ?? '') });
    }
  }
  all.sort((x, y) => String(y.updated_at ?? '').localeCompare(String(x.updated_at ?? '')));

  const query = q.trim().toLowerCase();
  const filtered = query
    ? all.filter((a) => String(a.title ?? '').toLowerCase().includes(query) || String(a.handle ?? '').toLowerCase().includes(query))
    : all;
  const start = (page - 1) * limit;
  return {
    items: filtered.slice(start, start + limit).map((a) => ({
      id: String(a.id),
      title: String(a.title ?? ''),
      handle: String(a.handle ?? ''),
      blog_id: a.blog_id,
      blog_handle: a.blog_handle,
      thumbnail: pickListImage(a) ?? undefined,
    })),
    page,
    page_size: limit,
    has_more: start + limit < filtered.length,
  };
}

export async function getArticle(accessToken: string, blogId: string, articleId: string) {
  const omni = createOmniClient(accessToken);
  const [article, blog] = await Promise.all([omni.articles.get(blogId, articleId), omni.blogs.get(blogId)]);
  if (!article.ok || !article.data) return null;
  const a = article.data;
  return {
    id: String(a.id),
    title: String(a.title ?? ''),
    handle: String(a.handle ?? ''),
    body_html: a.body_html ?? '',
    blog_id: blogId,
    blog_handle: blog.ok && blog.data?.handle ? String(blog.data.handle) : '',
  };
}

export async function getPage(accessToken: string, pageId: string) {
  const r = await createOmniClient(accessToken).pages.get(pageId);
  if (!r.ok || !r.data) return null;
  const p = r.data;
  return { id: String(p.id), title: String(p.title ?? ''), handle: String(p.handle ?? ''), body_html: p.body_html ?? '' };
}
