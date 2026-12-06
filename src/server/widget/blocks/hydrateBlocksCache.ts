import {
  blocksNeedProductHydration,
  collectMissingProductIds,
  mergeSnapshotsIntoBlocks,
} from '../../../shared/lib/hydrateBlockProductsCache.js';
import type { WidgetBlockRow } from '../../../shared/types/widget.js';
import { patchBlocksProductsCache } from '../../db/widgetBlocks.js';
import { fetchProductSnapshotsByIdsWithRetry } from '../../haravan/services/products.js';
import { logger } from '../../lib/logger.js';

/**
 * Bổ sung `products_cache` còn thiếu từ Haravan; `repairDb` = ghi lại vào DB để lần sau không phải lấy nữa.
 */
export async function hydrateProductsCache(
  token: string,
  orgId: string,
  blocks: WidgetBlockRow[],
  { repairDb = false }: { repairDb?: boolean } = {},
): Promise<WidgetBlockRow[]> {
  if (!blocksNeedProductHydration(blocks)) return blocks;
  const snapshots = await fetchProductSnapshotsByIdsWithRetry(token, collectMissingProductIds(blocks));
  const hydrated = mergeSnapshotsIntoBlocks(blocks, snapshots);
  if (repairDb) {
    const gained = hydrated.filter((b, i) => (b.products_cache?.length ?? 0) > (blocks[i]?.products_cache?.length ?? 0));
    if (gained.length > 0) {
      await patchBlocksProductsCache(orgId, gained).catch((err: unknown) => {
        logger.warn('patchBlocksProductsCache failed', { org_id: orgId, err });
      });
    }
  }
  return hydrated;
}
