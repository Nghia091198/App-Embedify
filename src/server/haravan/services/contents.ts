import { CONTENT_SCAN_BATCH_SIZE } from '../../../shared/constants/contentList.js';
import type { AdminContentListItem, AdminContentsScanPage } from '../../../shared/types/widget.js';
import { createOmniClient } from '../api/client.js';
import type { HrvArticle } from '../types/index.js';
import { type ContentScanInput, scanForPage } from './contentScan.js';
import { pickListImage } from './productSnapshot.js';

/** Trang & bài viết Haravan cho màn chọn nội dung và màn soạn block. */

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

function matchesTitleOrHandle(item: AdminContentListItem, query: string): boolean {
  return item.title.toLowerCase().includes(query) || item.handle.toLowerCase().includes(query);
}

export async function listPagesContent({ accessToken, page, limit, q, excludeIds }: ContentScanInput): Promise<AdminContentsScanPage> {
  const query = q.trim().toLowerCase();

  if (!query && !excludeIds) {
    const { items, rawCount } = await fetchPagesBatch(accessToken, page, limit);
    return { items, page, page_size: limit, has_more: rawCount >= limit, truncated: false, scanned: items.length };
  }

  const result = await scanForPage({
    fetchBatch: (apiPage) => fetchPagesBatch(accessToken, apiPage, CONTENT_SCAN_BATCH_SIZE),
    accept: (item) => !excludeIds?.has(item.id) && (!query || matchesTitleOrHandle(item, query)),
    page,
    limit,
  });
  return { items: result.items, page, page_size: limit, has_more: result.has_more, truncated: result.truncated, scanned: result.scanned };
}

type ArticleWithBlog = HrvArticle & { blog_id: string; blog_handle: string };

/**
 * Bài viết của MỌI blog gộp lại, mới cập nhật trước.
 * Haravan không có API liệt kê bài viết xuyên blog → lấy từng blog (tối đa 250 bài / blog).
 */
export async function listArticlesAggregated({ accessToken, page, limit, q, excludeIds }: ContentScanInput): Promise<AdminContentsScanPage> {
  const omni = createOmniClient(accessToken);
  const blogs = await omni.blogs.list({ limit: MAX_PER_REQUEST });
  if (!blogs.ok || !blogs.data) return { items: [], page, page_size: limit, has_more: false, truncated: false, scanned: 0 };

  const all: ArticleWithBlog[] = [];
  let truncated = false;
  for (const blog of blogs.data) {
    const r = await omni.articles.list(blog.id, { limit: MAX_PER_REQUEST, page: 1, published_status: 'any' });
    const batch = r.ok && r.data ? r.data : [];
    if (batch.length >= MAX_PER_REQUEST) truncated = true;
    for (const a of batch) {
      all.push({ ...a, blog_id: String(blog.id), blog_handle: String(blog.handle ?? '') });
    }
  }
  all.sort((x, y) => String(y.updated_at ?? '').localeCompare(String(x.updated_at ?? '')));

  const query = q.trim().toLowerCase();
  const filtered = all.filter(
    (a) =>
      !excludeIds?.has(String(a.id)) &&
      (!query || String(a.title ?? '').toLowerCase().includes(query) || String(a.handle ?? '').toLowerCase().includes(query)),
  );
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
    truncated,
    scanned: all.length,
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
