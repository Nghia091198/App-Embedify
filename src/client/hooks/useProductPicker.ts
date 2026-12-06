import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { useDebouncedValue } from '@/client/hooks/useDebouncedValue';
import { withTimeout } from '@/client/lib/requestTimeout';
import { listProductCollections, listProducts } from '@/client/services/productsService';
import { ProductStockFilter } from '@/shared/constants/productStock';
import type { AdminContentListItem, ProductCustomCollectionItem } from '@/shared/types/widget';

const SEARCH_DEBOUNCE_MS = 300;
export const PICKER_REQUEST_TIMEOUT_MS = 20_000;

export function useProductPicker({ enabled }: { enabled: boolean }) {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const [collectionId, setCollectionId] = useState('');
  const [stock, setStock] = useState<ProductStockFilter>(ProductStockFilter.All);
  const [collections, setCollections] = useState<ProductCustomCollectionItem[]>([]);
  const [collectionsLoading, setCollectionsLoading] = useState(false);
  const [items, setItems] = useState<AdminContentListItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useLayoutEffect(() => {
    setPage(1);
    setItems([]);
    setHasMore(true);
    setFailed(false);
  }, [debouncedSearch, collectionId, stock]);

  useEffect(() => {
    if (!enabled) return;
    const ctrl = new AbortController();
    void (async () => {
      setCollectionsLoading(true);
      const r = await listProductCollections(ctrl.signal);
      if (ctrl.signal.aborted) return;
      setCollections(r.ok && Array.isArray(r.data?.items) ? r.data.items : []);
      setCollectionsLoading(false);
    })();
    return () => ctrl.abort();
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const ctrl = new AbortController();
    const guard = withTimeout(ctrl.signal, PICKER_REQUEST_TIMEOUT_MS);
    void (async () => {
      setLoading(true);
      setFailed(false);
      const r = await listProducts({ page, q: debouncedSearch, collectionId, stock, signal: guard.signal });
      guard.dispose();
      if (ctrl.signal.aborted) return;
      if (r.ok && r.data) {
        const fetched = r.data.items;
        setItems((prev) => (page === 1 ? fetched : [...prev, ...fetched]));
        setHasMore(Boolean(r.data.has_more));
      } else {
        if (page === 1) setItems([]);
        setHasMore(false);
        setFailed(true);
      }
      setLoading(false);
    })();
    return () => {
      guard.dispose();
      ctrl.abort();
    };
  }, [enabled, debouncedSearch, page, collectionId, stock, attempt]);

  const retry = useCallback(() => {
    setPage(1);
    setItems([]);
    setHasMore(true);
    setAttempt((n) => n + 1);
  }, []);

  return {
    search,
    setSearch,
    collectionId,
    setCollectionId,
    stock,
    setStock,
    collections,
    collectionsLoading,
    items,
    loading,
    failed,
    retry,
    hasMore,
    scrollEnabled: items.length > 0 && !loading,
    loadMore: () => {
      if (!loading && hasMore) setPage((p) => p + 1);
    },
  };
}

export type ProductPickerState = ReturnType<typeof useProductPicker>;
