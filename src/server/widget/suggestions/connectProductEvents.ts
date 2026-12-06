import { onProductChange } from '../../haravan/webhook/productEvents.js';
import { toIndexedProductFromPayload } from './productIndex.js';
import { productIndexCache, type ProductIndexCache } from './productIndexCache.js';

let disconnect: (() => void) | null = null;

export function connectProductIndexToWebhooks(cache: ProductIndexCache = productIndexCache): () => void {
  disconnect?.();
  const stop = onProductChange((change) => {
    switch (change.kind) {
      case 'upsert': {
        const product = toIndexedProductFromPayload(change.payload);
        if (product) cache.upsert(change.orgId, product);
        else cache.invalidate(change.orgId);
        return;
      }
      case 'delete':
        cache.remove(change.orgId, change.productId);
        return;
      case 'invalidate':
        cache.invalidate(change.orgId);
        return;
      default: {
        const unhandled: never = change;
        return unhandled;
      }
    }
  });
  disconnect = stop;
  return stop;
}
