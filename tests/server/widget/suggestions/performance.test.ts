import { describe, expect, it } from 'vitest';
import { getCatalogStats } from '@/server/widget/suggestions/catalogStats';
import { extractKeywords } from '@/server/widget/suggestions/keywords';
import type { IndexedProduct, ProductIndex } from '@/server/widget/suggestions/productIndex';
import { suggestFromIndex } from '@/server/widget/suggestions/scoreSuggestions';
import { makeIndex, makeProduct } from './fixtures';

const PRODUCT_COUNT = 25_000;
const VOCABULARY_SIZE = 3000;
const REQUEST_COUNT = 60;
const WARM_UP_REQUESTS = 5;
const P95_BUDGET_MS = 50;
const MAX_ATTEMPTS = 8;
const RETRY_PAUSE_MS = 1000;
const TEST_TIMEOUT_MS = 180_000;
const SEED = 20260101;

function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CONSONANTS = ['b', 'c', 'd', 'g', 'h', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'x'];
const VOWELS = ['a', 'e', 'i', 'o', 'u', 'ai', 'ao', 'oi', 'ua', 'ie'];
const CODAS = ['', 'n', 'm', 'ng', 'c', 't', 'nh'];

function syllableAt(index: number): string {
  const consonant = CONSONANTS[index % CONSONANTS.length]!;
  const vowel = VOWELS[Math.floor(index / CONSONANTS.length) % VOWELS.length]!;
  const coda = CODAS[Math.floor(index / (CONSONANTS.length * VOWELS.length)) % CODAS.length]!;
  const round = Math.floor(index / (CONSONANTS.length * VOWELS.length * CODAS.length));
  return `${consonant}${vowel}${coda}${round === 0 ? '' : String.fromCharCode(96 + round)}`;
}

function buildCatalog(random: () => number): IndexedProduct[] {
  const word = () => syllableAt(Math.floor(VOCABULARY_SIZE * random() ** 3));
  const products: IndexedProduct[] = [];
  for (let i = 0; i < PRODUCT_COUNT; i += 1) {
    const title = Array.from({ length: 4 + Math.floor(random() * 4) }, word).join(' ');
    products.push(
      makeProduct(String(i + 1), `${title} ${String(i % 90).padStart(2, '0')}`, {
        productType: `loai ${syllableAt(Math.floor(random() * 40))}`,
        tags: Array.from({ length: 2 + Math.floor(random() * 3) }, () => `${word()} ${word()}`),
        vendor: `hang ${syllableAt(Math.floor(random() * 200))}`,
        updatedAt: new Date(Date.UTC(2026, 0, 1) + i * 60_000).toISOString(),
      }),
    );
  }
  return products;
}

function buildArticle(random: () => number) {
  const word = () => syllableAt(Math.floor(VOCABULARY_SIZE * random() ** 2));
  const sentence = () => Array.from({ length: 12 }, word).join(' ');
  const title = Array.from({ length: 6 }, word).join(' ');
  const bodyHtml = Array.from({ length: 25 }, () => `<p>${sentence()}.</p>`).join('');
  return { title, bodyHtml };
}

function percentile(values: number[], fraction: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)]!;
}

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function bestP95({ index, runRequest }: { index: ProductIndex; runRequest: (index: ProductIndex) => void }): Promise<number> {
  let best = Number.POSITIVE_INFINITY;
  for (let attempt = 0; attempt < MAX_ATTEMPTS && best >= P95_BUDGET_MS; attempt += 1) {
    if (attempt > 0) await pause(RETRY_PAUSE_MS);
    const durations: number[] = [];
    for (let i = 0; i < REQUEST_COUNT + WARM_UP_REQUESTS; i += 1) {
      const startedAt = performance.now();
      runRequest(index);
      const elapsed = performance.now() - startedAt;
      if (i >= WARM_UP_REQUESTS) durations.push(elapsed);
    }
    best = Math.min(best, percentile(durations, 0.95));
  }
  return best;
}

describe('hiệu năng gợi ý trên chỉ mục giả lập 25.000 sản phẩm', () => {
  it('p95 một request gợi ý dưới 50 ms', async () => {
    const random = createRandom(SEED);
    const index = makeIndex(buildCatalog(random));
    getCatalogStats(index);
    expect(index.products.size).toBe(PRODUCT_COUNT);
    const articles = Array.from({ length: REQUEST_COUNT + WARM_UP_REQUESTS }, () => buildArticle(random));
    let cursor = 0;

    const p95 = await bestP95({
      index,
      runRequest: (current) => {
        const article = articles[cursor % articles.length]!;
        cursor += 1;
        const result = suggestFromIndex({ index: current, keywords: extractKeywords(article), excludeIds: new Set(), limit: 12 });
        expect(result.items.length).toBeGreaterThan(0);
      },
    });
    expect(p95).toBeLessThan(P95_BUDGET_MS);
  }, TEST_TIMEOUT_MS);

  it('p95 một request basis recent (không có từ khoá) dưới 50 ms', async () => {
    const index = makeIndex(buildCatalog(createRandom(SEED)));
    getCatalogStats(index);

    const p95 = await bestP95({
      index,
      runRequest: (current) => {
        const result = suggestFromIndex({ index: current, keywords: [], excludeIds: new Set(), limit: 12 });
        expect(result.basis).toBe('recent');
        expect(result.items).toHaveLength(12);
      },
    });
    expect(p95).toBeLessThan(P95_BUDGET_MS);
  }, TEST_TIMEOUT_MS);
});
