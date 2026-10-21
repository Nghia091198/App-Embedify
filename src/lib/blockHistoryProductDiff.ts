import type { ProductHistoryChange } from '../types/widget.js';
import type { WidgetBlockRow } from '../types/widget.js';

function productTitle(block: WidgetBlockRow, productId: string): string {
  const p = block.products_cache?.find((x) => String(x.id) === String(productId));
  const t = p?.title?.trim();
  if (t) return t;
  return `Sản phẩm #${productId}`;
}

/** So sánh product_ids trong một block — thêm / xóa / đổi thứ tự. */
export function computeProductHistoryChanges(
  before: WidgetBlockRow | undefined,
  after: WidgetBlockRow | undefined,
): ProductHistoryChange[] {
  if (!before && !after) return [];
  const beforeIds = (before?.product_ids ?? []).map(String);
  const afterIds = (after?.product_ids ?? []).map(String);
  const changes: ProductHistoryChange[] = [];

  for (const id of beforeIds) {
    if (!afterIds.includes(id)) {
      changes.push({
        type: 'product_removed',
        product_id: id,
        product_title: productTitle(before!, id),
      });
    }
  }

  for (const id of afterIds) {
    if (!beforeIds.includes(id)) {
      changes.push({
        type: 'product_added',
        product_id: id,
        product_title: productTitle(after!, id),
      });
    }
  }

  for (const id of beforeIds) {
    if (!afterIds.includes(id)) continue;
    const from = beforeIds.indexOf(id);
    const to = afterIds.indexOf(id);
    if (from !== to) {
      changes.push({
        type: 'product_moved',
        product_id: id,
        product_title: productTitle(after!, id),
        from_index: from + 1,
        to_index: to + 1,
      });
    }
  }

  return changes;
}

export function formatProductHistoryChangeLabel(change: ProductHistoryChange): string {
  const title = change.product_title;
  if (change.type === 'product_added') return `Thêm sản phẩm「${title}」`;
  if (change.type === 'product_removed') return `Xóa sản phẩm「${title}」`;
  const from = change.from_index ?? 0;
  const to = change.to_index ?? 0;
  return `Dời sản phẩm「${title}」từ vị trí ${from} → ${to}`;
}
