import type { Request } from 'express';
import { logger } from '../../../lib/logger.js';
import { getSupabaseAdmin } from '../../../db/client.js';
import {
  blockRowsContainingProduct,
  parseBlockProductIds,
  parseProductsCache,
  parseWebhookProductIdFromBody,
  removeProductFromBlockData,
} from '../parseWebhookProduct.js';
import { parseWebhookOrgIdFromRequest } from '../parseWebhookOrgId.js';
import { emitProductChange } from '../productEvents.js';

/**
 * Khi merchant xóa sản phẩm: bỏ product_id khỏi block; block rỗng thì xóa block.
 */
export async function handleProductDeleted(req: Request): Promise<void> {
  const body = req.body as unknown;
  const productId = parseWebhookProductIdFromBody(body);
  const orgId = parseWebhookOrgIdFromRequest(req);
  if (orgId) {
    emitProductChange(productId ? { kind: 'delete', orgId, productId } : { kind: 'invalidate', orgId });
  }
  if (!productId || !orgId) {
    logger.warn('products/deleted: missing org_id or product id', {
      org_id: orgId ?? undefined,
      product_id: productId ?? undefined,
    });
    return;
  }

  try {
    const admin = getSupabaseAdmin();
    const { data: rows, error: fetchErr } = await admin
      .from('widget_blocks')
      .select('id, product_ids, products_cache')
      .eq('org_id', orgId)
      .is('deleted_at', null);
    if (fetchErr || !rows?.length) return;

    const blocks = blockRowsContainingProduct(rows, productId);
    if (blocks.length === 0) return;

    const now = new Date().toISOString();
    for (const row of blocks) {
      const rec = row as Record<string, unknown>;
      const blockId = String(rec.id);
      const ids = parseBlockProductIds(rec.product_ids);
      const cache = parseProductsCache(rec.products_cache);
      const { product_ids: newIds, products_cache: newCache, isEmpty } = removeProductFromBlockData(
        ids,
        cache,
        productId,
      );

      if (isEmpty) {
        const { error: delErr } = await admin.from('widget_blocks').delete().eq('id', blockId);
        if (delErr) {
          logger.warn('product deleted block delete failed', { org_id: orgId, block_id: blockId });
        } else {
          logger.info('block deleted (empty after product removal)', {
            org_id: orgId,
            block_id: blockId,
            product_id: productId,
          });
        }
      } else {
        const { error: upErr } = await admin
          .from('widget_blocks')
          .update({ product_ids: newIds, products_cache: newCache, updated_at: now })
          .eq('id', blockId);
        if (upErr) {
          logger.warn('product deleted block update failed', { org_id: orgId, block_id: blockId });
        }
      }
    }

    logger.info('product deleted from blocks', {
      org_id: orgId,
      product_id: productId,
      blocks_affected: blocks.length,
    });
  } catch (err) {
    logger.warn('handleProductDeleted failed', { org_id: orgId, product_id: productId });
    logger.error('webhook products/deleted failed', { err });
  }
}
