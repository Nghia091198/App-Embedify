import { MAX_PER_LINE } from './constants.js';
import type { IndexedProduct } from './productIndex.js';
import { COLOR_NAMES, SIZE_CODES } from './variants.js';

const NUMERIC = /^\d+$/;

function isVariantToken(token: string): boolean {
  return NUMERIC.test(token) || SIZE_CODES.has(token) || COLOR_NAMES.has(token);
}

export function lineKeyOf(product: IndexedProduct): string {
  const tokens = product.titleSegments.flat();
  let end = tokens.length;
  while (end > 1 && isVariantToken(tokens[end - 1]!)) end -= 1;
  return tokens.slice(0, end).join(' ');
}

export function spreadLines<T extends { product: IndexedProduct }>(items: readonly T[], limit: number): T[] {
  const max = Math.max(0, limit);
  const perLine = new Map<string, number>();
  const primary: T[] = [];
  const overflow: T[] = [];
  for (const item of items) {
    if (primary.length >= max) break;
    const key = lineKeyOf(item.product);
    const used = perLine.get(key) ?? 0;
    if (used < MAX_PER_LINE) {
      perLine.set(key, used + 1);
      primary.push(item);
    } else {
      overflow.push(item);
    }
  }
  return [...primary, ...overflow].slice(0, max);
}
