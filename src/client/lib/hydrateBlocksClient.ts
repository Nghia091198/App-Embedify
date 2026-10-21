import type { ProductSnapshot, WidgetBlockRow } from '../../shared/types/widget.js';
import { requiresBlogId } from '../../shared/constants/contentType.js';
import { api } from './apiClient.js';
import {
  blocksNeedProductHydration,
  collectMissingProductIds,
  mergeSnapshotsIntoBlocks,
  waitMs,
} from '../../shared/lib/hydrateBlockProductsCache.js';

async function fetchSnapshotsBatch(ids: string[]): Promise<ProductSnapshot[]> {
  const r = await api.post<{ snapshots?: ProductSnapshot[] }>('/api/admin/product-snapshots', {
    ids: ids.slice(0, 50),
  });
  return r.ok ? (r.data?.snapshots ?? []) : [];
}

/** Bổ sung `products_cache` qua API admin — retry khi Haravan/DB trả thiếu snapshot. */
export async function hydrateBlocksViaAdminApi(
  blocks: WidgetBlockRow[],
  opts?: { attempts?: number },
): Promise<WidgetBlockRow[]> {
  if (!blocksNeedProductHydration(blocks)) return blocks;
  const missing = collectMissingProductIds(blocks);
  const attempts = opts?.attempts ?? 3;
  const merged = new Map<string, ProductSnapshot>();
  for (let i = 0; i < attempts; i++) {
    try {
      const batch = await fetchSnapshotsBatch(missing);
      for (const s of batch) merged.set(String(s.id), s);
      if (merged.size >= missing.length) break;
    } catch {
      /* retry */
    }
    if (i < attempts - 1) await waitMs(350 * (i + 1));
  }
  return mergeSnapshotsIntoBlocks(blocks, [...merged.values()]);
}

export async function reloadBlocksFromApi(sel: {
  type: WidgetBlockRow['content_type'];
  id: string;
  blog_id?: string | null;
}): Promise<WidgetBlockRow[] | null> {
  const qs = new URLSearchParams();
  if (requiresBlogId(sel.type) && sel.blog_id) qs.set('blog_id', sel.blog_id);
  const r = await api.get<{ blocks?: WidgetBlockRow[] }>(`/api/admin/blocks/${sel.type}/${sel.id}`, {
    query: qs,
    // Gọi sau khi lưu — không dùng chung request GET cũ có thể đã bắt đầu trước khi lưu.
    dedupe: false,
  });
  if (!r.ok) return null;
  return r.data?.blocks ?? [];
}
