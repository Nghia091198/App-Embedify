import { fetchProductSnapshots } from '@/client/services/productsService';
import type { ProductSnapshot, WidgetBlockRow } from '@/shared/types/widget';
import {
  blocksNeedProductHydration,
  collectMissingProductIds,
  mergeSnapshotsIntoBlocks,
  waitMs,
} from '@/shared/lib/hydrateBlockProductsCache';

const HYDRATE_ATTEMPTS = 3;
const HYDRATE_RETRY_BASE_DELAY_MS = 350;

/** Bổ sung `products_cache` còn thiếu trong block — thử lại khi Haravan/DB trả thiếu snapshot. */
export async function hydrateBlocksViaAdminApi(blocks: WidgetBlockRow[]): Promise<WidgetBlockRow[]> {
  if (!blocksNeedProductHydration(blocks)) return blocks;
  const missing = collectMissingProductIds(blocks);
  const found = new Map<string, ProductSnapshot>();
  for (let attempt = 1; attempt <= HYDRATE_ATTEMPTS; attempt += 1) {
    for (const s of await fetchProductSnapshots(missing)) found.set(String(s.id), s);
    if (found.size >= missing.length) break;
    if (attempt < HYDRATE_ATTEMPTS) await waitMs(HYDRATE_RETRY_BASE_DELAY_MS * attempt);
  }
  return mergeSnapshotsIntoBlocks(blocks, [...found.values()]);
}
