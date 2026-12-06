import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { isEditorialContent, isMissingBlogId } from '../../../shared/constants/contentType.js';
import { hasHaravanWidgetMarkupInHtml } from '../../../shared/lib/mergeBodyForHaravan.js';
import type { AdminBlocksResponse } from '../../../shared/types/adminApi.js';
import type { ContentRef } from '../../../shared/types/widget.js';
import { listBlocksForContent, replaceBlocksForContent } from '../../db/widgetBlocks.js';
import type { ShopContext } from '../../hono/middleware/session.js';
import { logger } from '../../lib/logger.js';
import { hydrateProductsCache } from './hydrateBlocksCache.js';
import { fetchHaravanBodyHtml, shouldDeleteOrphanBlocks } from './orphanBlocks.js';

export interface LoadContentBlocksInput {
  shop: ShopContext;
  content: ContentRef;
}

export type LoadedBlocksBody = AdminBlocksResponse & { _cleanup?: { removed: number } };

export type LoadContentBlocksResult =
  | { kind: 'ok'; body: LoadedBlocksBody }
  | { kind: 'rejected'; code: typeof ApiErrorCode.BlogIdRequired };

export async function loadContentBlocks({ shop, content }: LoadContentBlocksInput): Promise<LoadContentBlocksResult> {
  if (isMissingBlogId(content)) return { kind: 'rejected', code: ApiErrorCode.BlogIdRequired };
  const { type, id } = content;
  const rows = await listBlocksForContent(shop.orgId, type, id);

  let haravanHasWidgetMarkup = false;
  if (rows.length === 0) {
    const body = await fetchHaravanBodyHtml(shop.token, content);
    if (body != null) haravanHasWidgetMarkup = hasHaravanWidgetMarkupInHtml(body);
  }

  if (rows.length > 0 && isEditorialContent(type) && (await shouldDeleteOrphanBlocks(shop.token, content))) {
    await replaceBlocksForContent(shop.orgId, type, id, []);
    logger.info('orphan blocks cleaned up', {
      org_id: shop.orgId,
      content_type: type,
      content_id: id,
      blocks_removed: rows.length,
    });
    return {
      kind: 'ok',
      body: { blocks: [], haravan_has_widget_markup: haravanHasWidgetMarkup, _cleanup: { removed: rows.length } },
    };
  }

  const blocks = await hydrateProductsCache(shop.token, shop.orgId, rows, { repairDb: true });
  return { kind: 'ok', body: { blocks, haravan_has_widget_markup: haravanHasWidgetMarkup } };
}
