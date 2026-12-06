import { ContentType } from '@/shared/constants/contentType';
import { POSITION_START } from '@/shared/lib/paragraphSlots';
import type { AdminContentListItem, ProductSnapshot, WidgetBlockRow, WidgetContentType } from '@/shared/types/widget';

export interface StorefrontLiveUrlInput {
  storefrontBase: string | undefined;
  type: WidgetContentType;
  handle: string;
  /** Bắt buộc với bài viết — URL storefront là /blogs/{blogHandle}/{handle}. */
  blogHandle?: string;
}

/** Link xem nội dung trên storefront. Thiếu domain / handle / blog handle (bài viết) → null. */
export function buildStorefrontLiveUrl({ storefrontBase, type, handle, blogHandle }: StorefrontLiveUrlInput): string | null {
  const base = storefrontBase?.trim().replace(/\/$/, '');
  if (!base || !handle) return null;
  const h = encodeURIComponent(handle);
  switch (type) {
    case ContentType.Page:
      return `${base}/pages/${h}`;
    case ContentType.Article:
      return blogHandle ? `${base}/blogs/${encodeURIComponent(blogHandle)}/${h}` : null;
    case ContentType.Product:
      return `${base}/products/${h}`;
    default: {
      const unhandled: never = type;
      return unhandled;
    }
  }
}

export function firstFreePosition({ positions, taken }: { positions: readonly string[]; taken: readonly string[] }): string {
  const used = new Set(taken);
  return positions.find((position) => !used.has(position)) ?? positions[positions.length - 1] ?? POSITION_START;
}

export function emptyBlock(index: number, contentType: WidgetContentType, contentId: string): WidgetBlockRow {
  const now = new Date().toISOString();
  return {
    id: `local-${crypto.randomUUID()}`,
    org_id: '',
    content_type: contentType,
    content_id: contentId,
    block_index: index,
    title: null,
    position: POSITION_START,
    display_type: 'grid',
    grid_desktop_cols: 4,
    grid_mobile_cols: 2,
    grid_gap_px: 12,
    slider_desktop_count: 4,
    slider_mobile_count: 1.5,
    product_ids: [],
    products_cache: [],
    created_at: now,
    updated_at: now,
  };
}

export function itemToSnapshot(it: AdminContentListItem): ProductSnapshot {
  return {
    id: it.id,
    title: it.title,
    handle: it.handle,
    url: it.handle ? `/products/${it.handle}` : '',
    description: '',
    body_html: null,
    vendor: null,
    type: null,
    tags: [],
    options: [],
    price: null,
    price_min: null,
    price_max: null,
    price_varies: false,
    compare_at_price: null,
    compare_at_price_min: null,
    compare_at_price_max: null,
    compare_at_price_varies: false,
    formatted_price: it.price ?? null,
    formatted_compare_at_price: null,
    available: it.available ?? true,
    published: it.published ?? true,
    published_at: null,
    created_at: null,
    updated_at: null,
    featured_image: it.thumbnail ?? null,
    images: [],
    variants: [],
    sku: it.sku ?? null,
  };
}
