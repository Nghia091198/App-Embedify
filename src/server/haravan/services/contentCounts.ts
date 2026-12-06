import { ContentType } from '../../../shared/constants/contentType.js';
import { createOmniClient } from '../api/client.js';

const BLOG_LIST_LIMIT = 250;

export type ContentTotals = Record<ContentType, number | null>;

async function countArticles(accessToken: string): Promise<number | null> {
  const omni = createOmniClient(accessToken);
  const blogs = await omni.blogs.list({ limit: BLOG_LIST_LIMIT });
  if (!blogs.ok || !blogs.data) return null;
  const counts = await Promise.all(blogs.data.map((blog) => omni.articles.count(blog.id)));
  let total = 0;
  for (const result of counts) {
    if (!result.ok || typeof result.data !== 'number') return null;
    total += result.data;
  }
  return total;
}

async function countOrNull(count: () => Promise<{ ok: boolean; data: number | null }>): Promise<number | null> {
  const result = await count();
  return result.ok && typeof result.data === 'number' ? result.data : null;
}

export async function countHaravanContents(accessToken: string): Promise<ContentTotals> {
  const omni = createOmniClient(accessToken);
  const [article, page, product] = await Promise.all([
    countArticles(accessToken),
    countOrNull(() => omni.pages.count()),
    countOrNull(() => omni.products.count()),
  ]);
  return { [ContentType.Article]: article, [ContentType.Page]: page, [ContentType.Product]: product };
}
