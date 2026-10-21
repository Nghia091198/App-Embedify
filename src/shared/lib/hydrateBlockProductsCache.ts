import type { ProductSnapshot, WidgetBlockRow } from '../types/widget.js';

/** Id sản phẩm có trong `product_ids` nhưng chưa có snapshot trong `products_cache`. */
export function collectMissingProductIds(blocks: WidgetBlockRow[]): string[] {
  const missing = new Set<string>();
  for (const b of blocks) {
    const cached = new Set((b.products_cache ?? []).map((p) => String(p.id)));
    for (const id of b.product_ids ?? []) {
      const sid = String(id).trim();
      if (sid && !cached.has(sid)) missing.add(sid);
    }
  }
  return [...missing];
}

export function blocksNeedProductHydration(blocks: WidgetBlockRow[]): boolean {
  return collectMissingProductIds(blocks).length > 0;
}

/** Gộp snapshot mới vào block, giữ thứ tự `product_ids`. */
export function mergeSnapshotsIntoBlocks(
  blocks: WidgetBlockRow[],
  snapshots: ProductSnapshot[],
): WidgetBlockRow[] {
  const byId = new Map(snapshots.map((s) => [String(s.id), s]));
  return blocks.map((b) => {
    const existing = new Map((b.products_cache ?? []).map((p) => [String(p.id), p]));
    const ordered: ProductSnapshot[] = [];
    for (const id of b.product_ids ?? []) {
      const sid = String(id);
      const snap = existing.get(sid) ?? byId.get(sid);
      if (snap) ordered.push(snap);
    }
    const prevLen = b.products_cache?.length ?? 0;
    if (ordered.length === prevLen && collectMissingProductIds([b]).length === 0) {
      return b;
    }
    return { ...b, products_cache: ordered };
  });
}

export function waitMs(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
