import type { HrvProduct } from '../../haravan/types/index.js';
import { toProductListItem } from '../../haravan/services/productSnapshot.js';
import type { CatalogStats } from './catalogStats.js';
import { segmentKeys } from './tokenizer.js';

export interface SearchableText {
  title: string;
  tags: readonly string[];
  productType: string | null;
  vendor: string | null;
}

export interface SearchFields {
  titleSegments: string[][];
  typeTagSegments: string[][];
  vendorSegments: string[][];
}

export interface IndexedProduct extends SearchFields {
  id: string;
  title: string;
  handle: string;
  tags: string[];
  productType: string | null;
  vendor: string | null;
  available: boolean;
  published: boolean;
  thumbnail: string | null;
  price: string | null;
  updatedAt: string;
}

export interface ProductIndex {
  builtAt: number;
  truncated: boolean;
  products: Map<string, IndexedProduct>;
  stats: CatalogStats | null;
}

function parseTags(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.filter((tag): tag is string => typeof tag === 'string').map((tag) => tag.trim()).filter(Boolean);
  if (typeof raw !== 'string') return [];
  return raw.split(',').map((tag) => tag.trim()).filter(Boolean);
}

function textOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export function buildSearchFields({ title, tags, productType, vendor }: SearchableText): SearchFields {
  const typeAndTags = productType === null ? [...tags] : [productType, ...tags];
  return {
    titleSegments: segmentKeys(title),
    typeTagSegments: typeAndTags.flatMap((text) => segmentKeys(text)),
    vendorSegments: vendor === null ? [] : segmentKeys(vendor),
  };
}

export function hasSameSearchableText(a: SearchableText, b: SearchableText): boolean {
  return a.title === b.title && a.productType === b.productType && a.vendor === b.vendor && a.tags.join('\n') === b.tags.join('\n');
}

export function upsertIntoIndex(index: ProductIndex, product: IndexedProduct): void {
  const previous = index.products.get(product.id);
  index.products.set(product.id, product);
  if (!previous || !hasSameSearchableText(previous, product)) index.stats = null;
}

export function removeFromIndex(index: ProductIndex, productId: string): void {
  if (index.products.delete(productId)) index.stats = null;
}

export function toIndexedProduct(raw: HrvProduct): IndexedProduct {
  const item = toProductListItem(raw);
  const tags = parseTags(raw.tags);
  const productType = textOrNull(raw.product_type);
  const vendor = textOrNull(raw.vendor);
  return {
    id: item.id,
    title: item.title,
    ...buildSearchFields({ title: item.title, tags, productType, vendor }),
    handle: item.handle,
    tags,
    productType,
    vendor,
    available: item.available === true,
    published: item.published === true,
    thumbnail: item.thumbnail ?? null,
    price: item.price ?? null,
    updatedAt: typeof raw.updated_at === 'string' ? raw.updated_at : '',
  };
}

export function toIndexedProductFromPayload(payload: unknown): IndexedProduct | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const raw = payload as HrvProduct;
  const id = raw.id;
  if ((typeof id !== 'number' && typeof id !== 'string') || String(id).trim() === '') return null;
  if (typeof raw.title !== 'string') return null;
  return toIndexedProduct(raw);
}
