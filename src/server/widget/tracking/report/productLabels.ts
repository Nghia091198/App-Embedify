import type { ProductSnapshot } from '../../../../shared/types/widget.js';
import type { ProductCacheRow } from '../../../db/widgetEventsReport.js';

export const PRODUCT_LOOKUP_MAX_IDS = 30;
export const PRODUCT_LABEL_TTL_MS = 5 * 60 * 1000;
export const PRODUCT_LABEL_CACHE_MAX = 2000;
const DEFAULT_VARIANT_TITLE = 'Default Title';

export interface ProductLabel {
  title: string;
  image: string | null;
  variants: ReadonlyMap<string, string>;
}

type LabelIndex = Map<string, ProductLabel>;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function textOf(value: unknown): string | null {
  if (typeof value === 'string' && value.trim() !== '') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

function variantTitlesOf(raw: unknown): Map<string, string> {
  const titles = new Map<string, string>();
  if (!Array.isArray(raw)) return titles;
  for (const item of raw) {
    const variant = asRecord(item);
    const id = textOf(variant?.id);
    const title = textOf(variant?.title);
    if (id && title && title !== DEFAULT_VARIANT_TITLE) titles.set(id, title);
  }
  return titles;
}

function toLabel(raw: unknown): { id: string; label: ProductLabel } | null {
  const product = asRecord(raw);
  const id = textOf(product?.id);
  const title = textOf(product?.title);
  if (!product || !id || !title) return null;
  return { id, label: { title, image: textOf(product.featured_image), variants: variantTitlesOf(product.variants) } };
}

export function buildProductLabelIndex(rows: readonly Pick<ProductCacheRow, 'products_cache'>[]): LabelIndex {
  const index: LabelIndex = new Map();
  for (const row of rows) {
    if (!Array.isArray(row.products_cache)) continue;
    for (const raw of row.products_cache) {
      const parsed = toLabel(raw);
      if (parsed && !index.has(parsed.id)) index.set(parsed.id, parsed.label);
    }
  }
  return index;
}

export function labelsFromSnapshots(snapshots: readonly ProductSnapshot[]): LabelIndex {
  return buildProductLabelIndex([{ products_cache: snapshots }]);
}

interface CacheEntry {
  label: ProductLabel | null;
  expiresAt: number;
}

export interface ProductLabelCache {
  get(key: string, now: number): CacheEntry | undefined;
  set(key: string, entry: CacheEntry): void;
}

export function createProductLabelCache(maxEntries: number = PRODUCT_LABEL_CACHE_MAX): ProductLabelCache {
  const entries = new Map<string, CacheEntry>();
  return {
    get(key, now) {
      const entry = entries.get(key);
      if (!entry) return undefined;
      if (entry.expiresAt <= now) {
        entries.delete(key);
        return undefined;
      }
      return entry;
    },
    set(key, entry) {
      if (entries.size >= maxEntries) {
        const oldest = entries.keys().next();
        if (!oldest.done) entries.delete(oldest.value);
      }
      entries.set(key, entry);
    },
  };
}

export interface ProductLabelDeps {
  listCacheRows: (orgId: string, contentIds: readonly string[]) => Promise<ProductCacheRow[]>;
  fetchSnapshots: (token: string, ids: string[]) => Promise<ProductSnapshot[]>;
  cache: ProductLabelCache;
  now: () => number;
  onFetchError: (err: unknown) => void;
}

export interface ResolveLabelsArgs {
  orgId: string;
  token: string;
  productIds: readonly string[];
  contentIds: readonly string[];
}

export async function resolveProductLabels(args: ResolveLabelsArgs, deps: ProductLabelDeps): Promise<LabelIndex> {
  const wanted = [...new Set(args.productIds)];
  const result: LabelIndex = new Map();
  if (wanted.length === 0) return result;

  const cacheRows = await deps.listCacheRows(args.orgId, [...new Set(args.contentIds)]);
  const fromBlocks = buildProductLabelIndex(cacheRows);
  for (const id of wanted) {
    const label = fromBlocks.get(id);
    if (label) result.set(id, label);
  }

  const now = deps.now();
  const missing: string[] = [];
  for (const id of wanted) {
    if (result.has(id)) continue;
    const cached = deps.cache.get(`${args.orgId}:${id}`, now);
    if (cached === undefined) missing.push(id);
    else if (cached.label) result.set(id, cached.label);
  }

  const lookup = missing.slice(0, PRODUCT_LOOKUP_MAX_IDS);
  if (lookup.length === 0) return result;
  let fetched: LabelIndex = new Map();
  try {
    fetched = labelsFromSnapshots(await deps.fetchSnapshots(args.token, lookup));
  } catch (err) {
    deps.onFetchError(err);
    return result;
  }
  for (const id of lookup) {
    const label = fetched.get(id) ?? null;
    deps.cache.set(`${args.orgId}:${id}`, { label, expiresAt: now + PRODUCT_LABEL_TTL_MS });
    if (label) result.set(id, label);
  }
  return result;
}
