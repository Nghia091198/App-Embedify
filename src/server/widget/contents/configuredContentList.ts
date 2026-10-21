import { ContentType } from '../../../shared/constants/contentType.js';
import type { AdminConfiguredContentItem, WidgetContentType } from '../../../shared/types/widget.js';
import type { ConfiguredContentKey } from '../../db/widgetBlocksConfigured.js';
import { getArticle, getPage } from '../../haravan/services/contents.js';
import { fetchProductsByIds } from '../../haravan/services/products.js';

export type { AdminConfiguredContentItem };

export interface HydrateConfiguredContentInput {
  accessToken: string;
  contentType: WidgetContentType;
  /** Nội dung đã có block (đọc từ DB) — chỉ có id + số block, cần lấy title/handle từ Haravan. */
  keys: ConfiguredContentKey[];
}

/** Bổ sung title/handle từ Haravan cho danh sách "nội dung đã cấu hình block". */
export async function hydrateConfiguredContentItems(
  input: HydrateConfiguredContentInput,
): Promise<AdminConfiguredContentItem[]> {
  const { accessToken, contentType, keys } = input;
  if (keys.length === 0) return [];
  switch (contentType) {
    case ContentType.Product:
      return hydrateProducts(accessToken, keys);
    case ContentType.Page:
      return hydratePages(accessToken, keys);
    case ContentType.Article:
      return hydrateArticles(accessToken, keys);
    default: {
      const unhandled: never = contentType;
      return unhandled;
    }
  }
}

/** Sản phẩm đã bị xoá trên Haravan → bỏ khỏi danh sách. */
async function hydrateProducts(accessToken: string, keys: ConfiguredContentKey[]): Promise<AdminConfiguredContentItem[]> {
  const products = await fetchProductsByIds(accessToken, keys.map((k) => k.content_id));
  const byId = new Map(products.map((p) => [p.id, p]));
  return keys.flatMap((k) => {
    const p = byId.get(k.content_id);
    return p ? [{ ...p, block_count: k.block_count }] : [];
  });
}

/** Trang đã bị xoá trên Haravan → bỏ khỏi danh sách. */
async function hydratePages(accessToken: string, keys: ConfiguredContentKey[]): Promise<AdminConfiguredContentItem[]> {
  const out: AdminConfiguredContentItem[] = [];
  for (const k of keys) {
    const p = await getPage(accessToken, k.content_id);
    if (p) out.push({ id: p.id, title: p.title, handle: p.handle, block_count: k.block_count });
  }
  return out;
}

/** Bài viết không lấy được (thiếu blog_id hoặc lỗi) → vẫn hiện với tên tạm để merchant mở và dọn block. */
async function hydrateArticles(accessToken: string, keys: ConfiguredContentKey[]): Promise<AdminConfiguredContentItem[]> {
  const out: AdminConfiguredContentItem[] = [];
  for (const k of keys) {
    const a = k.blog_id ? await getArticle(accessToken, k.blog_id, k.content_id) : null;
    out.push(
      a
        ? {
            id: a.id,
            title: a.title,
            handle: a.handle,
            blog_id: a.blog_id,
            blog_handle: a.blog_handle,
            block_count: k.block_count,
          }
        : {
            id: k.content_id,
            title: `Bài viết #${k.content_id}`,
            handle: '',
            blog_id: k.blog_id ?? undefined,
            block_count: k.block_count,
          },
    );
  }
  return out;
}
