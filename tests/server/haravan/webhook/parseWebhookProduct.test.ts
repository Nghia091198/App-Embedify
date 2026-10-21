import { describe, expect, it } from 'vitest';
import type { ProductSnapshot } from '@/shared/types/widget.js';
import {
  blockRowsContainingProduct,
  firstVariantPriceFromProduct,
  mergeProductIntoCache,
  parseBlockProductIds,
  parseWebhookProductIdFromBody,
  parseProductsCache,
  productWebhookPatchFromBody,
  removeProductFromBlockData,
} from '@/server/haravan/webhook/parseWebhookProduct.js';

const snap = (id: string, title: string): ProductSnapshot =>
  ({
    id,
    title,
    handle: id,
    price: 100,
  }) as ProductSnapshot;

describe('parseWebhookProductIdFromBody', () => {
  it('id top-level', () => {
    expect(parseWebhookProductIdFromBody({ id: 101, org_id: '1' })).toBe('101');
    expect(parseWebhookProductIdFromBody({ id: 'p-9' })).toBe('p-9');
  });

  it('product_id và nested product.id', () => {
    expect(parseWebhookProductIdFromBody({ product_id: 55 })).toBe('55');
    expect(parseWebhookProductIdFromBody({ product: { id: 77 } })).toBe('77');
  });

  it('thiếu id → null', () => {
    expect(parseWebhookProductIdFromBody({ org_id: '1' })).toBeNull();
  });
});

describe('firstVariantPriceFromProduct', () => {
  it('số và formatted_price', () => {
    expect(
      firstVariantPriceFromProduct({
        variants: [{ price: 1500000, formatted_price: '1.500.000 ₫' }],
      }),
    ).toEqual({ price: 1500000, formatted: '1.500.000 ₫' });
  });

  it('price string', () => {
    expect(
      firstVariantPriceFromProduct({
        variants: [{ price: '2.000.000' }],
      }),
    ).toEqual({ price: 2000000, formatted: null });
  });
});

describe('mergeProductIntoCache', () => {
  it('chỉ cập nhật đúng product_id', () => {
    const cache = [snap('1', 'A'), snap('2', 'B')];
    const out = mergeProductIntoCache(cache, '2', { title: 'B2', updated_at: 't' });
    expect(out[0].title).toBe('A');
    expect(out[1].title).toBe('B2');
    expect(out[1].updated_at).toBe('t');
  });
});

describe('removeProductFromBlockData', () => {
  it('còn sản phẩm khác', () => {
    const r = removeProductFromBlockData(['1', '2'], [snap('1', 'A'), snap('2', 'B')], '1');
    expect(r.isEmpty).toBe(false);
    expect(r.product_ids).toEqual(['2']);
    expect(r.products_cache).toHaveLength(1);
    expect(r.products_cache[0].id).toBe('2');
  });

  it('block rỗng sau khi xóa', () => {
    const r = removeProductFromBlockData(['9'], [snap('9', 'X')], '9');
    expect(r.isEmpty).toBe(true);
    expect(r.product_ids).toEqual([]);
    expect(r.products_cache).toEqual([]);
  });
});

describe('blockRowsContainingProduct', () => {
  it('lọc block có product_id', () => {
    const rows = [
      { id: 'b1', product_ids: ['1', '2'], products_cache: [] },
      { id: 'b2', product_ids: ['3'], products_cache: [] },
    ];
    expect(blockRowsContainingProduct(rows, '2')).toHaveLength(1);
    expect(blockRowsContainingProduct(rows, '2')[0].id).toBe('b1');
  });
});

describe('productWebhookPatchFromBody', () => {
  it('gộp title, ảnh, giá', () => {
    const patch = productWebhookPatchFromBody(
      {
        title: 'SP mới',
        images: [{ src: 'https://img/x.jpg' }],
        variants: [{ price: 99, formatted_price: '99 ₫' }],
      },
      '2026-01-01',
    );
    expect(patch.title).toBe('SP mới');
    expect(patch.featured_image).toBe('https://img/x.jpg');
    expect(patch.price).toBe(99);
    expect(patch.updated_at).toBe('2026-01-01');
  });
});

describe('parseProductsCache', () => {
  it('JSON string', () => {
    const arr = [snap('1', 'A')];
    expect(parseProductsCache(JSON.stringify(arr))).toHaveLength(1);
  });

  it('parseBlockProductIds', () => {
    expect(parseBlockProductIds([1, '2'])).toEqual(['1', '2']);
  });
});
