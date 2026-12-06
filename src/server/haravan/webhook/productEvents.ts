import { logger } from '../../lib/logger.js';

export type ProductChange =
  | { kind: 'upsert'; orgId: string; payload: unknown }
  | { kind: 'delete'; orgId: string; productId: string }
  | { kind: 'invalidate'; orgId: string };

export type ProductChangeListener = (change: ProductChange) => void;

const listeners = new Set<ProductChangeListener>();

export function onProductChange(listener: ProductChangeListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitProductChange(change: ProductChange): void {
  for (const listener of [...listeners]) {
    try {
      listener(change);
    } catch (err) {
      logger.warn('product change listener failed', {
        org_id: change.orgId,
        kind: change.kind,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }
}
