import { type CatalogStats, fieldLength } from './catalogStats.js';
import {
  BM25_B,
  BM25_K1,
  FIELD_WEIGHTS,
  KEYWORD_LOOKUP_LIMIT,
  NGRAM_BOOST,
  RELATED_MIN_SINGLE_IDF,
  SCORE_COMPARE_FACTOR,
  SEARCH_FIELDS,
  SearchField,
} from './constants.js';
import type { Keyword } from './keywords.js';
import type { IndexedProduct } from './productIndex.js';

export type FieldCounts = Record<SearchField, number>;

export interface KeywordMatches {
  keyword: Keyword;
  idf: number;
  matches: Map<string, FieldCounts>;
}

export interface RankedProduct {
  product: IndexedProduct;
  score: number;
  matched: string[];
  qualifiesAsRelated: boolean;
}

interface ProductHit {
  selected: KeywordMatches;
  counts: FieldCounts;
}

export function roundScore(value: number): number {
  return Math.round(value * SCORE_COMPARE_FACTOR) / SCORE_COMPARE_FACTOR;
}

export function inverseDocumentFrequency({ productCount, documentFrequency }: { productCount: number; documentFrequency: number }): number {
  const rest = Math.max(0, productCount - documentFrequency);
  return Math.log(1 + (rest + 0.5) / (documentFrequency + 0.5));
}

export function saturate(weightedTermFrequency: number): number {
  return ((BM25_K1 + 1) * weightedTermFrequency) / (BM25_K1 + weightedTermFrequency);
}

export function countPhrase(segments: readonly (readonly string[])[], phrase: readonly string[]): number {
  let count = 0;
  for (const segment of segments) {
    for (let start = 0; start + phrase.length <= segment.length; start += 1) {
      let same = true;
      for (let offset = 0; offset < phrase.length; offset += 1) {
        if (segment[start + offset] !== phrase[offset]) {
          same = false;
          break;
        }
      }
      if (same) count += 1;
    }
  }
  return count;
}

export function containsSubphrase(phraseKey: string, partKey: string): boolean {
  return ` ${phraseKey} `.includes(` ${partKey} `);
}

export function findPhraseMatches({
  phrase,
  stats,
  products,
}: {
  phrase: readonly string[];
  stats: CatalogStats;
  products: ReadonlyMap<string, IndexedProduct>;
}): Map<string, FieldCounts> {
  const lists: ReadonlySet<string>[] = [];
  for (const syllable of new Set(phrase)) {
    const ids = stats.postings.get(syllable);
    if (!ids) return new Map();
    lists.push(ids);
  }
  lists.sort((a, b) => a.size - b.size);
  const [smallest, ...others] = lists;
  const matches = new Map<string, FieldCounts>();
  if (!smallest) return matches;

  for (const id of smallest) {
    if (!others.every((ids) => ids.has(id))) continue;
    const product = products.get(id);
    if (!product) continue;
    const counts: FieldCounts = {
      [SearchField.Title]: countPhrase(product.titleSegments, phrase),
      [SearchField.TypeTag]: countPhrase(product.typeTagSegments, phrase),
      [SearchField.Vendor]: countPhrase(product.vendorSegments, phrase),
    };
    if (counts.title + counts.typeTag + counts.vendor > 0) matches.set(id, counts);
  }
  return matches;
}

export function weightedTermFrequency({ product, counts, stats }: { product: IndexedProduct; counts: FieldCounts; stats: CatalogStats }): number {
  let total = 0;
  for (const field of SEARCH_FIELDS) {
    if (counts[field] === 0) continue;
    const average = stats.averageLength[field];
    const lengthFactor = average > 0 ? 1 - BM25_B + (BM25_B * fieldLength(product, field)) / average : 1;
    total += (FIELD_WEIGHTS[field] * counts[field]) / lengthFactor;
  }
  return total;
}

function compareKeys(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function selectLookupKeywords({
  keywords,
  stats,
  products,
  limit = KEYWORD_LOOKUP_LIMIT,
}: {
  keywords: readonly Keyword[];
  stats: CatalogStats;
  products: ReadonlyMap<string, IndexedProduct>;
  limit?: number;
}): KeywordMatches[] {
  const found: KeywordMatches[] = [];
  for (const keyword of keywords) {
    const matches = findPhraseMatches({ phrase: keyword.key.split(' '), stats, products });
    if (matches.size === 0) continue;
    const idf = inverseDocumentFrequency({ productCount: stats.productCount, documentFrequency: matches.size });
    found.push({ keyword, idf, matches });
  }
  found.sort((a, b) => b.keyword.weight * b.idf - a.keyword.weight * a.idf || compareKeys(a.keyword.key, b.keyword.key));
  return found.slice(0, Math.max(0, limit));
}

function isSubsumed(hit: ProductHit, hits: readonly ProductHit[]): boolean {
  return hits.some(
    (other) =>
      other.selected.keyword.size > hit.selected.keyword.size &&
      other.selected.keyword.weight >= hit.selected.keyword.weight &&
      containsSubphrase(other.selected.keyword.key, hit.selected.keyword.key),
  );
}

export function rankProducts({
  keywords,
  stats,
  products,
  isCandidate,
}: {
  keywords: readonly Keyword[];
  stats: CatalogStats;
  products: ReadonlyMap<string, IndexedProduct>;
  isCandidate: (product: IndexedProduct) => boolean;
}): RankedProduct[] {
  const hitsByProduct = new Map<string, ProductHit[]>();
  for (const selected of selectLookupKeywords({ keywords, stats, products })) {
    for (const [id, counts] of selected.matches) {
      const product = products.get(id);
      if (!product || !isCandidate(product)) continue;
      const hits = hitsByProduct.get(id);
      if (hits) hits.push({ selected, counts });
      else hitsByProduct.set(id, [{ selected, counts }]);
    }
  }

  const ranked: RankedProduct[] = [];
  for (const [id, hits] of hitsByProduct) {
    const product = products.get(id);
    if (!product) continue;
    const standing = hits.filter((hit) => !isSubsumed(hit, hits));
    const contributions = standing.map((hit) => {
      const { keyword, idf } = hit.selected;
      const value = keyword.weight * NGRAM_BOOST[keyword.size] * idf * saturate(weightedTermFrequency({ product, counts: hit.counts, stats }));
      return { hit, value };
    });
    let total = 0;
    for (const { value } of contributions) total += value;
    contributions.sort(
      (a, b) =>
        b.value - a.value ||
        b.hit.selected.keyword.size - a.hit.selected.keyword.size ||
        compareKeys(a.hit.selected.keyword.key, b.hit.selected.keyword.key),
    );
    ranked.push({
      product,
      score: roundScore(total),
      matched: contributions.map(({ hit }) => hit.selected.keyword.term),
      qualifiesAsRelated: standing.some(({ selected }) => selected.keyword.size > 1 || selected.idf >= RELATED_MIN_SINGLE_IDF),
    });
  }
  return ranked;
}
