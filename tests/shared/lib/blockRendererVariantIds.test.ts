import { describe, expect, it } from 'vitest';
import { renderBlockHtml, type RenderBlockInput } from '@/shared/lib/blockRenderer';
import type { ProductSnapshot } from '@/shared/types/widget';

function product(id: string, variantIds: string[]): ProductSnapshot {
  return {
    id,
    title: `Sản phẩm ${id}`,
    handle: `san-pham-${id}`,
    url: `/products/san-pham-${id}`,
    sku: null,
    featured_image: null,
    images: [],
    options: [],
    price: 100000,
    compare_at_price: null,
    formatted_price: '100.000đ',
    formatted_compare_at_price: null,
    variants: variantIds.map((variantId) => ({ id: variantId, title: `Phân loại ${variantId}`, available: true, price: 100000 })),
  } as unknown as ProductSnapshot;
}

function block(overrides: Partial<RenderBlockInput> = {}): RenderBlockInput {
  return {
    block_title: null,
    position: 'end',
    display_type: 'grid',
    grid_desktop_cols: 4,
    grid_mobile_cols: 2,
    grid_gap_px: 12,
    slider_desktop_count: 4,
    slider_mobile_count: 1.5,
    products: [product('11', ['111', '112']), product('22', ['221'])],
    enable_add_to_cart: true,
    enable_quick_view: false,
    show_price: true,
    show_variants: false,
    show_quantity: false,
    show_product_thumbs: false,
    product_thumb_count: 4,
    enable_contact: false,
    contact_label: 'Liên hệ',
    contact_url: '',
    ...overrides,
  };
}

describe('thẻ sản phẩm trong khung: data-variant-ids', () => {
  it('mỗi thẻ có danh sách variant của sản phẩm, kể cả khi tắt xem nhanh', () => {
    const html = renderBlockHtml(block());
    expect(html).toContain('data-product-id="11" data-handle="san-pham-11" data-variant-ids="111,112"');
    expect(html).toContain('data-product-id="22" data-handle="san-pham-22" data-variant-ids="221"');
  });

  it('chế độ slider cũng có', () => {
    const html = renderBlockHtml(block({ display_type: 'slider' }));
    expect(html).toContain('data-variant-ids="111,112"');
  });

  it('href của link sản phẩm không đổi', () => {
    const html = renderBlockHtml(block());
    expect(html).toContain('href="/products/san-pham-11"');
    expect(html).not.toMatch(/href="[^"]*[?#]wg/);
  });
});
