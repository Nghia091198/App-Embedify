import { SuggestionBasis } from '../../../shared/constants/suggestions.js';
import { rankProducts } from './bm25.js';
import { getCatalogStats } from './catalogStats.js';
import { RELATED_MIN_SCORE_RATIO } from './constants.js';
import { spreadLines } from './diversity.js';
import type { Keyword } from './keywords.js';
import type { IndexedProduct, ProductIndex } from './productIndex.js';

export interface ScoredProduct {
  product: IndexedProduct;
  score: number;
  matched: string[];
}

export interface SuggestionResult {
  items: ScoredProduct[];
  basis: SuggestionBasis;
}

export function isEligible(product: IndexedProduct, excludeIds: ReadonlySet<string>): boolean {
  return product.published && product.available && !excludeIds.has(product.id);
}

export function compareIds(a: string, b: string): number {
  if (a.length !== b.length) return a.length - b.length;
  return a < b ? -1 : a > b ? 1 : 0;
}

function updatedAtMs(product: IndexedProduct): number {
  const ms = Date.parse(product.updatedAt);
  return Number.isNaN(ms) ? 0 : ms;
}

function byRecency(a: IndexedProduct, b: IndexedProduct): number {
  return updatedAtMs(b) - updatedAtMs(a) || compareIds(a.id, b.id);
}

export function suggestFromIndex({
  index,
  keywords,
  excludeIds,
  limit,
}: {
  index: ProductIndex;
  keywords: readonly Keyword[];
  excludeIds: ReadonlySet<string>;
  limit: number;
}): SuggestionResult {
  const max = Math.max(0, limit);
  const isCandidate = (product: IndexedProduct) => isEligible(product, excludeIds);

  if (keywords.length > 0) {
    const ranked = rankProducts({ keywords, stats: getCatalogStats(index), products: index.products, isCandidate })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || byRecency(a.product, b.product));
    const top = ranked[0]?.score ?? 0;
    const kept = ranked.filter((entry) => entry.score >= top * RELATED_MIN_SCORE_RATIO);
    if (kept.some((entry) => entry.qualifiesAsRelated)) {
      const items = kept.map(({ product, score, matched }) => ({ product, score, matched }));
      return { items: spreadLines(items, max), basis: SuggestionBasis.Related };
    }
  }

  const recent: ScoredProduct[] = [];
  for (const product of index.products.values()) {
    if (isCandidate(product)) recent.push({ product, score: 0, matched: [] });
  }
  recent.sort((a, b) => byRecency(a.product, b.product));
  return { items: spreadLines(recent, max), basis: SuggestionBasis.Recent };
}
