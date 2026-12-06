import type { ProductCacheRow } from '../../../db/widgetEventsReport.js';
import { buildProductLabelIndex } from './productLabels.js';

const COMBINING_MARKS_RE = /[\u0300-\u036f]/g;

export function normalizeSearchText(value: string): string {
  return value.normalize('NFD').replace(COMBINING_MARKS_RE, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase();
}

export function matchProductIdsByTitle(
  rows: readonly Pick<ProductCacheRow, 'products_cache'>[],
  query: string,
  limit: number,
): string[] {
  const tokens = normalizeSearchText(query).split(/\s+/).filter(Boolean);
  if (tokens.length === 0 || limit <= 0) return [];
  const matches: string[] = [];
  for (const [productId, label] of buildProductLabelIndex(rows)) {
    const title = normalizeSearchText(label.title);
    if (tokens.every((token) => title.includes(token))) matches.push(productId);
    if (matches.length >= limit) break;
  }
  return matches;
}
