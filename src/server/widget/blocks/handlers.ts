import type { Response } from 'express';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { ApiRoute } from '../../../shared/constants/apiRoutes.js';
import { ContentType, parseContentType } from '../../../shared/constants/contentType.js';
import { waitMs } from '../../../shared/lib/hydrateBlockProductsCache.js';
import type { ContentRef } from '../../../shared/types/widget.js';
import { getSupabaseAdmin } from '../../db/client.js';
import { replaceBlocksForContent } from '../../db/widgetBlocks.js';
import type { HaravanRequest } from '../../haravan/types/index.js';
import { sendError } from '../../lib/http/sendError.js';
import { logger } from '../../lib/logger.js';
import { requireShopSession } from '../http.js';
import { checkContentStatus } from './orphanBlocks.js';

const ORPHAN_SCAN_THROTTLE_MS = 150;

// ─── POST /api/admin/cleanup-orphan-blocks ──────────────────

/**
 * Quét block mồ côi của TRANG. Bài viết bị bỏ qua (DB không lưu blog_id → không gọi được Haravan);
 * loadContentBlocks tự dọn khi merchant mở bài. Tốn nhiều request Haravan → nghỉ giữa mỗi nội dung.
 */
export async function adminCleanupOrphanBlocks(req: HaravanRequest, res: Response): Promise<void> {
  const shop = requireShopSession(req, res);
  if (!shop) return;
  try {
    const { data, error } = await getSupabaseAdmin()
      .from('widget_blocks')
      .select('content_type, content_id')
      .eq('org_id', shop.orgId)
      .is('deleted_at', null);
    if (error) throw error;

    const contents = new Map<string, ContentRef>();
    for (const row of (data ?? []) as Array<{ content_type?: string; content_id?: string }>) {
      const type = parseContentType(row.content_type);
      const id = row.content_id != null ? String(row.content_id).trim() : '';
      if (type && id) contents.set(`${type}:${id}`, { type, id });
    }

    let cleaned = 0;
    let articlesSkipped = 0;
    const details: Array<{ content_type: string; content_id: string; reason: string }> = [];

    for (const content of contents.values()) {
      switch (content.type) {
        case ContentType.Product:
          continue;
        case ContentType.Article:
          articlesSkipped += 1;
          continue;
        case ContentType.Page:
          break;
        default: {
          const unhandled: never = content.type;
          throw new Error(`unhandled content type ${String(unhandled)}`);
        }
      }

      const status = await checkContentStatus(shop.token, content);
      if (status !== 'exists') {
        await replaceBlocksForContent(shop.orgId, content.type, content.id, []);
        cleaned += 1;
        details.push({ content_type: content.type, content_id: content.id, reason: status });
        logger.info('cleanup orphan block', {
          org_id: shop.orgId,
          content_type: content.type,
          content_id: content.id,
          reason: status,
        });
      }
      await waitMs(ORPHAN_SCAN_THROTTLE_MS);
    }

    res.json({
      ok: true,
      cleaned,
      articles_skipped: articlesSkipped,
      details,
      note: 'Article: không có blog_id trong DB — mở bài trong admin để loadContentBlocks dọn orphan.',
    });
  } catch (err) {
    logger('adminCleanupOrphanBlocks', ApiRoute.AdminCleanupOrphanBlocks, err, { org_id: shop.orgId });
    sendError(res, ApiErrorCode.InternalError);
  }
}
