import { useCallback, useEffect, useMemo, useState } from 'react';

type Listener<T> = (entry: CacheEntry<T>) => void;

interface CacheEntry<T> {
  data?: T;
  error?: unknown;
  updatedAt: number;
  promise?: Promise<T>;
  listeners: Set<Listener<T>>;
}

const CACHE = new Map<string, CacheEntry<unknown>>();

function getOrCreateEntry<T>(key: string): CacheEntry<T> {
  let entry = CACHE.get(key) as CacheEntry<T> | undefined;
  if (!entry) {
    entry = { updatedAt: 0, listeners: new Set<Listener<T>>() };
    CACHE.set(key, entry as CacheEntry<unknown>);
  }
  return entry;
}

function notify<T>(entry: CacheEntry<T>) {
  entry.listeners.forEach((listener) => listener(entry));
}

async function runFetch<T>(key: string, fetcher: () => Promise<T>, force: boolean): Promise<T> {
  const entry = getOrCreateEntry<T>(key);
  if (!force && entry.promise) return entry.promise;

  const p = (async () => {
    try {
      const next = await fetcher();
      entry.data = next;
      entry.error = undefined;
      entry.updatedAt = Date.now();
      return next;
    } catch (err) {
      entry.error = err;
      throw err;
    } finally {
      entry.promise = undefined;
      notify(entry);
    }
  })();

  entry.promise = p;
  notify(entry);
  return p;
}

export interface SWRRevalidateOptions {
  foreground?: boolean;
  force?: boolean;
}

interface UseSWRResourceOptions<T> {
  key: string;
  fetcher: () => Promise<T>;
  staleTimeMs?: number;
  revalidateOnFocus?: boolean;
  enabled?: boolean;
}

interface UseSWRResourceResult<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  validating: boolean;
  revalidate: (opts?: SWRRevalidateOptions) => Promise<T | undefined>;
  mutate: (updater: T | ((prev: T | undefined) => T)) => void;
}

export function useSWRResource<T>({
  key,
  fetcher,
  staleTimeMs = 30_000,
  revalidateOnFocus = true,
  enabled = true,
}: UseSWRResourceOptions<T>): UseSWRResourceResult<T> {
  const entry = useMemo(() => getOrCreateEntry<T>(key), [key]);
  const [data, setData] = useState<T | undefined>(entry.data);
  const [error, setError] = useState<unknown>(entry.error);
  const [validating, setValidating] = useState<boolean>(Boolean(entry.promise));
  const [loading, setLoading] = useState<boolean>(enabled && !entry.data && !entry.promise);
  const [syncedEntry, setSyncedEntry] = useState(entry);
  if (syncedEntry !== entry) {
    setSyncedEntry(entry);
    setData(entry.data);
    setError(entry.error);
    setValidating(Boolean(entry.promise));
    setLoading(enabled && !entry.data && !entry.promise);
  }

  useEffect(() => {
    const listener: Listener<T> = (nextEntry) => {
      setData(nextEntry.data);
      setError(nextEntry.error);
      setValidating(Boolean(nextEntry.promise));
      setLoading(enabled && !nextEntry.data && Boolean(nextEntry.promise));
    };
    entry.listeners.add(listener);
    listener(entry);
    return () => {
      entry.listeners.delete(listener);
    };
  }, [enabled, entry]);

  const revalidate = useCallback(
    async (opts?: SWRRevalidateOptions) => {
      if (!enabled) return undefined;
      const foreground = opts?.foreground === true;
      const force = opts?.force === true;
      if (foreground) setLoading(!entry.data);
      try {
        return await runFetch(key, fetcher, force);
      } catch {
        return undefined;
      } finally {
        if (foreground) setLoading(false);
      }
    },
    [enabled, entry.data, fetcher, key],
  );

  useEffect(() => {
    if (!enabled) return;
    const stale = Date.now() - entry.updatedAt > staleTimeMs;
    if (!entry.data || stale) {
      void revalidate({ foreground: !entry.data, force: false });
    }
  }, [enabled, entry.data, entry.updatedAt, revalidate, staleTimeMs]);

  useEffect(() => {
    if (!enabled || !revalidateOnFocus) return;
    const onFocus = () => {
      if (document.visibilityState !== 'visible') return;
      const stale = Date.now() - entry.updatedAt > staleTimeMs;
      if (stale) void revalidate({ foreground: false, force: false });
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [enabled, entry.updatedAt, revalidate, revalidateOnFocus, staleTimeMs]);

  const mutate = useCallback(
    (updater: T | ((prev: T | undefined) => T)) => {
      const target = getOrCreateEntry<T>(key);
      target.data =
        typeof updater === 'function' ? (updater as (prev: T | undefined) => T)(target.data) : updater;
      target.error = undefined;
      target.updatedAt = Date.now();
      notify(target);
    },
    [key],
  );

  return { data, error, loading, validating, revalidate, mutate };
}

export function invalidateSWR(keyPrefix: string): void {
  for (const [key, entry] of CACHE) {
    if (key.startsWith(keyPrefix)) entry.updatedAt = 0;
  }
}
