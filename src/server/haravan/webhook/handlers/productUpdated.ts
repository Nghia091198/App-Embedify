import type { Request } from 'express';
import { logger } from '../../../lib/logger.js';
import { getSupabaseAdmin } from '../../../db/client.js';
import {
  blockRowsContainingProduct,
  mergeProductIntoCache,
  parseProductsCache,
  parseWebhookProductIdFromBody,
  productWebhookPatchFromBody,
} from '../parseWebhookProduct.js';
import type { HaravanProductWebhookBody } from '../../types/index.js';
import { emitProductChange } from '../productEvents.js';
import { parseWebhookOrgIdFromRequest } from '../parseWebhookOrgId.js';

/**
 * Khi merchant cập nhật sản phẩm trên Haravan:
 * tìm widget_blocks chứa product_id, merge snapshot trong products_cache.
 */
export async function handleProductUpdated(req: Request): Promise<void> {
  const body = req.body as unknown;
  const productId = parseWebhookProductIdFromBody(body);
  const orgId = parseWebhookOrgIdFromRequest(req);
  if (orgId) {
    emitProductChange(productId ? { kind: 'upsert', orgId, payload: body } : { kind: 'invalidate', orgId });
  }
  if (!productId || !orgId) {
    logger.warn('products/update: missing org_id or product id', {
      org_id: orgId ?? undefined,
      product_id: productId ?? undefined,
    });
    return;
  }

  const product = body as HaravanProductWebhookBody;
  const bodyHtmlRaw =
    body && typeof body === 'object' && 'body_html' in (body as Record<string, unknown>)
      ? (body as Record<string, unknown>).body_html
      : undefined;
  const bodyHtmlTrimmed = typeof bodyHtmlRaw === 'string' ? bodyHtmlRaw.trim() : null;

  try {
    const admin = getSupabaseAdmin();

    /** `body_html` rỗng → xóa mọi block widget gắn sản phẩm đó (content_type = product). */
    if (bodyHtmlTrimmed !== null && bodyHtmlTrimmed === '') {
      const { error } = await admin
        .from('widget_blocks')
        .delete()
        .eq('org_id', orgId)
        .eq('content_type', 'product')
        .eq('content_id', productId)
        .is('deleted_at', null);
      if (error) throw error;
      logger.info('product blocks deleted (empty body_html)', { org_id: orgId, product_id: productId });
      return;
    }

    const { data: rows, error: fetchErr } = await admin
      .from('widget_blocks')
      .select('id, product_ids, products_cache')
      .eq('org_id', orgId)
      .is('deleted_at', null);
    if (fetchErr || !rows?.length) return;

    const blocks = blockRowsContainingProduct(rows, productId);
    if (blocks.length === 0) return;

    const now = new Date().toISOString();
    const patch = productWebhookPatchFromBody(product, now);

    for (const row of blocks) {
      const rec = row as Record<string, unknown>;
      const blockId = String(rec.id);
      const cache = parseProductsCache(rec.products_cache);
      const updated = mergeProductIntoCache(cache, productId, patch);

      const { error: upErr } = await admin
        .from('widget_blocks')
        .update({ products_cache: updated, updated_at: now })
        .eq('id', blockId);
      if (upErr) {
        logger.warn('product update block write failed', { org_id: orgId, block_id: blockId });
      }
    }

    logger.info('product updated in cache', {
      org_id: orgId,
      product_id: productId,
      blocks_affected: blocks.length,
    });
  } catch (err) {
    logger.warn('handleProductUpdated failed', { org_id: orgId, product_id: productId });
    logger.error('webhook products/update failed', { err });
  }
}
