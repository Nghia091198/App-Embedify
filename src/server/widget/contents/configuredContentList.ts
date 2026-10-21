import type { ConfiguredContentKey } from '../../db/widgetBlocksConfigured.js';
import type {
  AdminConfiguredContentItem,
  WidgetContentType,
} from '../../../shared/types/widget.js';
import { getArticle, getPage } from '../../haravan/services/contents.js';
import { fetchProductsByIds } from '../../haravan/services/products.js';

export type { AdminConfiguredContentItem };

export async function hydrateConfiguredContentItems(
  accessToken: string,
  contentType: WidgetContentType,
  keys: ConfiguredContentKey[],
): Promise<AdminConfiguredContentItem[]> {
  if (keys.length === 0) return [];

  if (contentType === 'product') {
    const products = await fetchProductsByIds(
      accessToken,
      keys.map((k) => k.content_id),
    );
    const byId = new Map(products.map((p) => [p.id, p]));
    return keys
      .map((k) => {
        const p = byId.get(k.content_id);
        if (!p) return null;
        return { ...p, block_count: k.block_count };
      })
      .filter((x): x is AdminConfiguredContentItem => x != null);
  }

  const out: AdminConfiguredContentItem[] = [];
  for (const k of keys) {
    if (contentType === 'page') {
      const p = await getPage(accessToken, k.content_id);
      if (p) {
        out.push({
          id: p.id,
          title: p.title,
          handle: p.handle,
          block_count: k.block_count,
        });
      }
      continue;
    }

    if (contentType === 'article') {
      if (k.blog_id) {
        const a = await getArticle(accessToken, k.blog_id, k.content_id);
        if (a) {
          out.push({
            id: a.id,
            title: a.title,
            handle: a.handle,
            blog_id: a.blog_id,
            blog_handle: a.blog_handle,
            block_count: k.block_count,
          });
          continue;
        }
      }
      out.push({
        id: k.content_id,
        title: `Bài viết #${k.content_id}`,
        handle: '',
        blog_id: k.blog_id ?? undefined,
        block_count: k.block_count,
      });
    }
  }
  return out;
}
