import { PRODUCT_INDEX_MAX_TOTAL_PRODUCTS, PRODUCT_INDEX_REFRESH_AFTER_MS, PRODUCT_INDEX_TTL_MS } from './constants.js';
import { type IndexedProduct, type ProductIndex, removeFromIndex, upsertIntoIndex } from './productIndex.js';

interface CacheEntry {
  index: ProductIndex;
  lastUsed: number;
}

interface InflightBuild {
  promise: Promise<ProductIndex>;
  invalidated: boolean;
  pending: Array<(index: ProductIndex) => void>;
}

export interface ProductIndexCacheOptions {
  ttlMs: number;
  refreshAfterMs?: number;
  maxTotalProducts: number;
  now: () => number;
}

type BuildIndex = () => Promise<ProductIndex>;

export class ProductIndexCache {
  private readonly entries = new Map<string, CacheEntry>();
  private readonly inflight = new Map<string, InflightBuild>();
  private readonly failures = new Map<string, unknown>();
  private tick = 0;

  constructor(private readonly options: ProductIndexCacheOptions) {}

  get(orgId: string, build: BuildIndex): Promise<ProductIndex> {
    const entry = this.freshEntry(orgId);
    if (entry) {
      entry.lastUsed = ++this.tick;
      return Promise.resolve(entry.index);
    }
    return this.startBuild(orgId, build);
  }

  async lookup(orgId: string, build: BuildIndex, waitMs: number): Promise<ProductIndex | null> {
    const entry = this.freshEntry(orgId);
    if (entry) {
      entry.lastUsed = ++this.tick;
      if (this.needsRefresh(entry)) this.refreshInBackground(orgId, build);
      return entry.index;
    }
    const failure = this.failures.get(orgId);
    if (failure !== undefined && !this.inflight.has(orgId)) {
      this.failures.delete(orgId);
      throw failure;
    }
    const building = this.startBuild(orgId, build);
    const finished = await settleWithin(building, waitMs);
    if (finished) return finished.index;
    building.catch((err: unknown) => {
      this.failures.set(orgId, err);
    });
    return null;
  }

  isBuilding(orgId: string): boolean {
    return this.inflight.has(orgId);
  }

  private needsRefresh(entry: CacheEntry): boolean {
    const refreshAfterMs = this.options.refreshAfterMs ?? this.options.ttlMs;
    return this.options.now() - entry.index.builtAt >= refreshAfterMs;
  }

  private refreshInBackground(orgId: string, build: BuildIndex): void {
    if (this.inflight.has(orgId)) return;
    this.startBuild(orgId, build).catch(() => undefined);
  }

  private startBuild(orgId: string, build: BuildIndex): Promise<ProductIndex> {
    const running = this.inflight.get(orgId);
    if (running) return running.promise;
    this.failures.delete(orgId);

    const state: InflightBuild = { promise: Promise.resolve(null as unknown as ProductIndex), invalidated: false, pending: [] };
    state.promise = (async () => {
      try {
        const index = await build();
        for (const apply of state.pending) apply(index);
        if (!state.invalidated) {
          this.entries.set(orgId, { index, lastUsed: ++this.tick });
          this.evictOverLimit(orgId);
        }
        return index;
      } finally {
        if (this.inflight.get(orgId) === state) this.inflight.delete(orgId);
      }
    })();
    this.inflight.set(orgId, state);
    return state.promise;
  }

  upsert(orgId: string, product: IndexedProduct): boolean {
    const running = this.inflight.get(orgId);
    if (running) running.pending.push((index) => upsertIntoIndex(index, product));
    const entry = this.freshEntry(orgId);
    if (!entry) return Boolean(running);
    upsertIntoIndex(entry.index, product);
    this.evictOverLimit(orgId);
    return true;
  }

  remove(orgId: string, productId: string): boolean {
    const running = this.inflight.get(orgId);
    if (running) running.pending.push((index) => removeFromIndex(index, productId));
    const entry = this.freshEntry(orgId);
    if (!entry) return Boolean(running);
    removeFromIndex(entry.index, productId);
    return true;
  }

  invalidate(orgId: string): void {
    this.entries.delete(orgId);
    const running = this.inflight.get(orgId);
    if (running) running.invalidated = true;
  }

  clear(): void {
    this.entries.clear();
    this.inflight.clear();
    this.failures.clear();
    this.tick = 0;
  }

  has(orgId: string): boolean {
    return this.freshEntry(orgId) !== undefined;
  }

  totalProducts(): number {
    let total = 0;
    for (const entry of this.entries.values()) total += entry.index.products.size;
    return total;
  }

  cachedOrgIds(): string[] {
    return [...this.entries.keys()];
  }

  private freshEntry(orgId: string): CacheEntry | undefined {
    const entry = this.entries.get(orgId);
    if (!entry) return undefined;
    if (this.options.now() - entry.index.builtAt >= this.options.ttlMs) {
      this.entries.delete(orgId);
      return undefined;
    }
    return entry;
  }

  private evictOverLimit(keepOrgId: string): void {
    while (this.totalProducts() > this.options.maxTotalProducts) {
      let oldestOrg: string | null = null;
      let oldestUsed = Number.POSITIVE_INFINITY;
      for (const [orgId, entry] of this.entries) {
        if (orgId === keepOrgId || entry.lastUsed >= oldestUsed) continue;
        oldestOrg = orgId;
        oldestUsed = entry.lastUsed;
      }
      if (oldestOrg === null) return;
      this.entries.delete(oldestOrg);
    }
  }
}

function settleWithin<T>(work: Promise<T>, waitMs: number): Promise<{ index: T } | null> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(null), waitMs);
    work.then(
      (index) => {
        clearTimeout(timer);
        resolve({ index });
      },
      (err: unknown) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export const productIndexCache = new ProductIndexCache({
  ttlMs: PRODUCT_INDEX_TTL_MS,
  refreshAfterMs: PRODUCT_INDEX_REFRESH_AFTER_MS,
  maxTotalProducts: PRODUCT_INDEX_MAX_TOTAL_PRODUCTS,
  now: () => Date.now(),
});
