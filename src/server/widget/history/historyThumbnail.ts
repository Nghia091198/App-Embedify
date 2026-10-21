import { normalizeHaravanImageUrl } from '../../../shared/lib/haravanImageUrl.js';
import type { ProductSnapshot } from '../../../shared/types/widget.js';

type BlockWithCache = {
  block_index?: number;
  product_ids?: string[];
  products_cache?: ProductSnapshot[] | null;
};

/** URL ảnh từ ProductSnapshot (featured_image string hoặc images[0]). */
export function productSnapshotImageUrl(p: ProductSnapshot | null | undefined): string | null {
  if (!p) return null;
  const fi = p.featured_image;
  if (typeof fi === 'string') {
    const n = normalizeHaravanImageUrl(fi);
    if (n) return n;
  }
  const img0 = p.images?.[0];
  if (img0?.src) return normalizeHaravanImageUrl(img0.src);
  return null;
}

/** Ảnh SP đầu tiên trong các block. */
export function firstProductImageFromBlocks(blocks: BlockWithCache[]): string | null {
  for (const b of blocks) {
    for (const p of b.products_cache ?? []) {
      const img = productSnapshotImageUrl(p);
      if (img) return img;
    }
  }
  return null;
}

export function mergeBlocksForHistoryThumbs(
  before: BlockWithCache[],
  input: BlockWithCache[],
  saved: BlockWithCache[],
): BlockWithCache[] {
  const map = new Map<number, BlockWithCache>();
  const add = (b: BlockWithCache, fallbackIndex: number) => {
    const bi = typeof b.block_index === 'number' && Number.isFinite(b.block_index) ? b.block_index : fallbackIndex;
    const prev = map.get(bi);
    const cache =
      (b.products_cache && b.products_cache.length > 0 ? b.products_cache : null) ??
      prev?.products_cache ??
      [];
    const product_ids =
      (b.product_ids && b.product_ids.length > 0 ? b.product_ids : null) ?? prev?.product_ids ?? [];
    map.set(bi, { block_index: bi, products_cache: cache, product_ids });
  };
  before.forEach((b, i) => add(b, i));
  input.forEach((b, i) => add(b, i));
  saved.forEach((b, i) => add(b, i));
  return [...map.values()].sort((a, b) => (a.block_index ?? 0) - (b.block_index ?? 0));
}

/** Thumbnail cho 1 dòng lịch sử — ưu tiên SP trong block tương ứng. */
export function pickHistoryThumbnailForBlock(
  blockIndex: number,
  fallback: string | null | undefined,
  blocks: BlockWithCache[],
): string | null {
  const block = blocks.find((b) => b.block_index === blockIndex) ?? blocks[blockIndex];
  if (block) {
    for (const p of block.products_cache ?? []) {
      const img = productSnapshotImageUrl(p);
      if (img) return img;
    }
  }
  return normalizeHaravanImageUrl(fallback);
}

export function resolveHistoryThumbnailCandidates(
  explicit: string | null | undefined,
  ...blockGroups: BlockWithCache[][]
): string | null {
  const fromExplicit = normalizeHaravanImageUrl(explicit);
  if (fromExplicit) return fromExplicit;
  for (const group of blockGroups) {
    const fromBlocks = firstProductImageFromBlocks(group);
    if (fromBlocks) return fromBlocks;
  }
  return null;
}
