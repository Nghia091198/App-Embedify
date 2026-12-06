import { SEARCH_FIELDS, SearchField } from './constants.js';
import type { IndexedProduct, ProductIndex } from './productIndex.js';

export interface CatalogStats {
  productCount: number;
  averageLength: Readonly<Record<SearchField, number>>;
  postings: ReadonlyMap<string, ReadonlySet<string>>;
}

const NUMERIC = /^\d+$/;

export function fieldSegments(product: IndexedProduct, field: SearchField): readonly (readonly string[])[] {
  switch (field) {
    case SearchField.Title:
      return product.titleSegments;
    case SearchField.TypeTag:
      return product.typeTagSegments;
    case SearchField.Vendor:
      return product.vendorSegments;
    default: {
      const unhandled: never = field;
      return unhandled;
    }
  }
}

export function fieldLength(product: IndexedProduct, field: SearchField): number {
  let length = 0;
  for (const segment of fieldSegments(product, field)) length += segment.length;
  return length;
}

export function buildCatalogStats(products: Iterable<IndexedProduct>): CatalogStats {
  const totals: Record<SearchField, number> = { [SearchField.Title]: 0, [SearchField.TypeTag]: 0, [SearchField.Vendor]: 0 };
  const postings = new Map<string, Set<string>>();
  let productCount = 0;

  for (const product of products) {
    productCount += 1;
    for (const field of SEARCH_FIELDS) {
      for (const segment of fieldSegments(product, field)) {
        totals[field] += segment.length;
        for (const syllable of segment) {
          if (NUMERIC.test(syllable)) continue;
          const ids = postings.get(syllable);
          if (ids) ids.add(product.id);
          else postings.set(syllable, new Set([product.id]));
        }
      }
    }
  }

  const divisor = Math.max(productCount, 1);
  return {
    productCount,
    averageLength: {
      [SearchField.Title]: totals[SearchField.Title] / divisor,
      [SearchField.TypeTag]: totals[SearchField.TypeTag] / divisor,
      [SearchField.Vendor]: totals[SearchField.Vendor] / divisor,
    },
    postings,
  };
}

export function getCatalogStats(index: ProductIndex): CatalogStats {
  if (!index.stats) index.stats = buildCatalogStats(index.products.values());
  return index.stats;
}
