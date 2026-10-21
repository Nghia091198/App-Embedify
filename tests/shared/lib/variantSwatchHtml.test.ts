import { describe, expect, it } from 'vitest';
import type { ProductSnapshot } from '@/shared/types/widget.js';
import {
  buildVariantSwatchesHtml,
  variantSwatchImageSrc,
  variantsForSwatchDisplay,
} from '@/shared/lib/variantSwatchHtml.js';

const baseProduct = (): ProductSnapshot =>
  ({
    id: '1',
    title: 'SP',
    handle: 'sp',
    url: '/products/sp',
    description: '',
    options: ['Màu'],
    images: [
      {
        id: 'img1',
        src: 'https://cdn.example/a.jpg',
        alt: null,
        position: 0,
        width: null,
        height: null,
        variant_ids: ['v2'],
      },
    ],
    variants: [
      {
        id: 'v1',
        product_id: '1',
        title: 'Đỏ',
        option1: 'Đỏ',
        option2: null,
        option3: null,
        sku: null,
        barcode: null,
        price: 100,
        compare_at_price: null,
        formatted_price: '100',
        formatted_compare_at_price: null,
        available: true,
        inventory_quantity: 1,
        inventory_management: null,
        inventory_policy: null,
        requires_shipping: true,
        taxable: true,
        weight: null,
        weight_unit: null,
        grams: null,
        position: null,
        featured_image: { id: 'i', src: 'https://cdn.example/red.jpg', alt: null, position: 0, width: null, height: null, variant_ids: [] },
      },
      {
        id: 'v2',
        product_id: '1',
        title: 'Xanh',
        option1: 'Xanh',
        option2: null,
        option3: null,
        sku: null,
        barcode: null,
        price: 100,
        compare_at_price: null,
        formatted_price: '100',
        formatted_compare_at_price: null,
        available: true,
        inventory_quantity: 1,
        inventory_management: null,
        inventory_policy: null,
        requires_shipping: true,
        taxable: true,
        weight: null,
        weight_unit: null,
        grams: null,
        position: null,
        featured_image: null,
      },
    ],
  }) as ProductSnapshot;

describe('variantSwatchHtml', () => {
  it('ưu tiên featured_image rồi images.variant_ids', () => {
    const p = baseProduct();
    expect(variantSwatchImageSrc(p.variants[0], p.images)).toBe('https://cdn.example/red.jpg');
    expect(variantSwatchImageSrc(p.variants[1], p.images)).toBe('https://cdn.example/a.jpg');
  });

  it('build HTML swatch ảnh khi có featured_image hoặc images.variant_ids', () => {
    const html = buildVariantSwatchesHtml(baseProduct());
    expect(html).toContain('wg-product-variants');
    expect(html).toContain('data-variant-id="v1"');
    expect(html).toContain('data-variant-id="v2"');
    expect(html).toContain('https://cdn.example/red.jpg');
    expect(html).toContain('https://cdn.example/a.jpg');
  });

  it('swatch chữ khi variant không có ảnh', () => {
    const p = baseProduct();
    p.variants = [
      {
        ...p.variants[0],
        featured_image: null,
      },
    ];
    p.images = [];
    const html = buildVariantSwatchesHtml(p);
    expect(html).toContain('wg-variant-swatch--text');
    expect(html).toContain('Đỏ');
  });

  it('không có variant → rỗng', () => {
    const p = { ...baseProduct(), variants: [] };
    expect(variantsForSwatchDisplay(p)).toEqual([]);
    expect(buildVariantSwatchesHtml(p)).toBe('');
  });
});
