import { useEffect, useState } from 'react';
import { listProductCollections } from '@/client/services/productsService';
import type { ProductCustomCollectionItem } from '@/shared/types/widget';

export interface ProductCollectionsState {
  collections: ProductCustomCollectionItem[];
  loading: boolean;
}

export function useProductCollections(enabled = true): ProductCollectionsState {
  const [collections, setCollections] = useState<ProductCustomCollectionItem[]>([]);
  const [loading, setLoading] = useState(enabled);

  useEffect(() => {
    if (!enabled) return;
    const ctrl = new AbortController();
    void (async () => {
      setLoading(true);
      const r = await listProductCollections(ctrl.signal);
      if (ctrl.signal.aborted) return;
      setCollections(r.ok && Array.isArray(r.data?.items) ? r.data.items : []);
      setLoading(false);
    })();
    return () => ctrl.abort();
  }, [enabled]);

  return { collections, loading };
}
