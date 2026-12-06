import { buildSearchFields, type IndexedProduct, type ProductIndex } from '@/server/widget/suggestions/productIndex';

export function makeProduct(id: string, title: string, overrides: Partial<IndexedProduct> = {}): IndexedProduct {
  const tags = overrides.tags ?? [];
  const productType = overrides.productType ?? null;
  const vendor = overrides.vendor ?? null;
  return {
    id,
    title,
    ...buildSearchFields({ title, tags, productType, vendor }),
    handle: `sp-${id}`,
    tags,
    productType,
    vendor,
    available: true,
    published: true,
    thumbnail: null,
    price: '100.000 ₫',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

export function makeIndex(products: IndexedProduct[], builtAt = 0): ProductIndex {
  return { builtAt, truncated: false, products: new Map(products.map((product) => [product.id, product])), stats: null };
}

export function makeFillers(count: number, prefix = 'f'): IndexedProduct[] {
  return Array.from({ length: count }, (_, i) => makeProduct(`${prefix}${i}`, `Phụ kiện qz${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}`));
}

export function rawProduct(id: number, overrides: Record<string, unknown> = {}) {
  return {
    id,
    title: `Sản phẩm ${id}`,
    handle: `sp-${id}`,
    available: true,
    published: true,
    published_at: '2026-01-01T00:00:00Z',
    tags: 'a, b',
    product_type: 'Áo',
    vendor: 'Hãng',
    updated_at: '2026-02-01T00:00:00Z',
    variants: [{ sku: `SKU${id}`, price: 100000, inventory_quantity: overrides.available === false ? 0 : 5 }],
    images: [],
    ...overrides,
  };
}
