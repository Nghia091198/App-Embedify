import type { Response } from 'express';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { ApiRoute } from '../../../shared/constants/apiRoutes.js';
import {
  ContentType,
  isEditorialContent,
  isMissingBlogId,
  parseContentType,
  requiresBlogId,
} from '../../../shared/constants/contentType.js';
import { computeBlockSaveEvents } from '../../../shared/lib/blockHistoryDiff.js';
import {
  blocksNeedProductHydration,
  collectMissingProductIds,
  mergeSnapshotsIntoBlocks,
  waitMs,
} from '../../../shared/lib/hydrateBlockProductsCache.js';
import { hasHaravanWidgetMarkupInHtml } from '../../../shared/lib/mergeBodyForHaravan.js';
import type { SaveBlocksResponse } from '../../../shared/types/adminApi.js';
import type { ContentRef, WidgetBlockRow, WidgetConfigParsed } from '../../../shared/types/widget.js';
import { resolveAppOrigin } from '../../config/appOrigin.js';
import { getSupabaseAdmin } from '../../db/client.js';
import { insertBlockHistoryEvents } from '../../db/widgetBlockHistory.js';
import { listBlocksForContent, patchBlocksProductsCache, replaceBlocksForContent } from '../../db/widgetBlocks.js';
import { getWidgetConfigParsed } from '../../db/widgetConfig.js';
import { fetchProductSnapshotsByIdsWithRetry } from '../../haravan/services/products.js';
import { pushWidgetBlocksToHaravanBody } from '../../haravan/services/widgetBody.js';
import type { HaravanRequest } from '../../haravan/types/index.js';
import { sendError } from '../../lib/http/sendError.js';
import { logger } from '../../lib/logger.js';
import { resolveContentRepresentativeThumbnail } from '../history/contentThumbnail.js';
import { noStore, requireShopSession, type ShopSession } from '../http.js';
import { resolveOperatorEmailForSession } from '../operatorEmail.js';
import { publicFlags } from '../renderFlags.js';
import { parseBlocksInput } from './blockInput.js';
import { checkContentStatus, fetchHaravanBodyHtml, shouldDeleteOrphanBlocks } from './orphanBlocks.js';

const ORPHAN_SCAN_THROTTLE_MS = 150;

function optionalString(raw: unknown): string | undefined {
  const s = raw != null ? String(raw).trim() : '';
  return s || undefined;
}

/**
 * Bổ sung `products_cache` còn thiếu từ Haravan; `repairDb` = ghi lại vào DB để lần sau không phải lấy nữa.
 */
async function hydrateProductsCache(
  token: string,
  orgId: string,
  blocks: WidgetBlockRow[],
  { repairDb = false }: { repairDb?: boolean } = {},
): Promise<WidgetBlockRow[]> {
  if (!blocksNeedProductHydration(blocks)) return blocks;
  const snapshots = await fetchProductSnapshotsByIdsWithRetry(token, collectMissingProductIds(blocks));
  const hydrated = mergeSnapshotsIntoBlocks(blocks, snapshots);
  if (repairDb) {
    const gained = hydrated.filter((b, i) => (b.products_cache?.length ?? 0) > (blocks[i]?.products_cache?.length ?? 0));
    if (gained.length > 0) {
      await patchBlocksProductsCache(orgId, gained).catch((err: unknown) => {
        logger.warn('patchBlocksProductsCache failed', { org_id: orgId, err });
      });
    }
  }
  return hydrated;
}

// ─── GET /api/admin/blocks/:contentType/:contentId ──────────
export async function adminGetBlocks(req: HaravanRequest, res: Response): Promise<void> {
  const shop = requireShopSession(req, res);
  if (!shop) return;
  const type = parseContentType(String(req.params.contentType ?? ''));
  const id = String(req.params.contentId ?? '').trim();
  if (!type || !id) {
    sendError(res, ApiErrorCode.BadParams);
    return;
  }
  const content: ContentRef = { type, id, blogId: optionalString(req.query.blog_id) };
  if (isMissingBlogId(content)) {
    sendError(res, ApiErrorCode.BlogIdRequired);
    return;
  }
  try {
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
      noStore(res).json({ blocks: [], haravan_has_widget_markup: haravanHasWidgetMarkup, _cleanup: { removed: rows.length } });
      return;
    }

    const blocks = await hydrateProductsCache(shop.token, shop.orgId, rows, { repairDb: true });
    noStore(res).json({ blocks, haravan_has_widget_markup: haravanHasWidgetMarkup });
  } catch (err) {
    logger('adminGetBlocks', ApiRoute.AdminBlocksOfContent, err, { org_id: shop.orgId });
    sendError(res, ApiErrorCode.InternalError);
  }
}

// ─── POST /api/admin/blocks ─────────────────────────────────

/** Ghi lịch sử (thêm/xoá/sửa block). Lỗi KHÔNG chặn việc lưu — trả về để client biết. */
async function recordBlockHistory(input: {
  shop: ShopSession;
  content: ContentRef;
  contentTitle: string;
  explicitThumbnail: string;
  before: WidgetBlockRow[];
  after: WidgetBlockRow[];
}): Promise<{ events: number; error?: string }> {
  const { shop, content, contentTitle, explicitThumbnail, before, after } = input;
  try {
    const events = computeBlockSaveEvents(before, after);
    const contentThumbnail = await resolveContentRepresentativeThumbnail(shop.token, content.type, content.id, {
      explicit: explicitThumbnail,
      blogId: content.blogId,
    });
    await insertBlockHistoryEvents(shop.orgId, {
      content_type: content.type,
      content_id: content.id,
      content_title: contentTitle,
      content_thumbnail: contentThumbnail,
      actor_name: shop.session.orgname ?? shop.session.user_name ?? null,
      actor_email: await resolveOperatorEmailForSession(shop.session, shop.token),
      events,
    });
    if (events.length > 0) {
      logger.info('block history written', { org_id: shop.orgId, content_id: content.id, count: events.length });
    }
    return { events: events.length };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    logger('recordBlockHistory', ApiRoute.AdminBlocks, err, { org_id: shop.orgId, content_id: content.id });
    return { events: 0, error };
  }
}

/** Đẩy block vào body_html trên Haravan (placeholder iframe, hoặc HTML tĩnh khi không xác định được origin app). */
async function pushBlocksToHaravan(input: {
  req: HaravanRequest;
  shop: ShopSession;
  content: ContentRef;
  blocks: WidgetBlockRow[];
  cfg: WidgetConfigParsed;
}): Promise<Pick<SaveBlocksResponse, 'haravan_touched' | 'haravan_touch_error' | 'haravan_embed'>> {
  const { req, shop, content, blocks, cfg } = input;
  const { origin: appOrigin, source } = resolveAppOrigin(req);
  if (source === 'request') {
    logger.warn('APP_ORIGIN unset; iframe src uses request Host', { org_id: shop.orgId, inferred_host: appOrigin });
  }
  if (source === 'none') {
    logger.warn('No APP_ORIGIN and could not infer Host — static HTML only, no iframe', { org_id: shop.orgId });
  }

  const pushed = await pushWidgetBlocksToHaravanBody({
    accessToken: shop.token,
    content: { ...content, blogId: requiresBlogId(content.type) ? content.blogId : undefined },
    blocks,
    flags: publicFlags(cfg, null),
    appOrigin,
    orgId: shop.orgId,
  });
  if (!pushed.ok) logger.warn('Haravan body push failed', { org_id: shop.orgId, message: pushed.message });

  return {
    haravan_touched: pushed.ok,
    haravan_touch_error: pushed.ok ? undefined : pushed.message,
    haravan_embed: {
      iframe_in_body: blocks.length > 0 && Boolean(appOrigin),
      app_origin_source: source,
      app_origin_used: appOrigin,
    },
  };
}

/** Lưu block: kiểm tra → lấy snapshot sản phẩm → ghi DB → ghi lịch sử → đẩy lên Haravan. */
export async function adminPostBlocks(req: HaravanRequest, res: Response): Promise<void> {
  const shop = requireShopSession(req, res);
  if (!shop) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const type = parseContentType(String(body.content_type ?? ''));
  const id = String(body.content_id ?? '').trim();
  const rawBlocks = Array.isArray(body.blocks) ? body.blocks : null;
  if (!type || !id || !rawBlocks) {
    sendError(res, ApiErrorCode.InvalidBody);
    return;
  }
  const content: ContentRef = { type, id, blogId: optionalString(body.blog_id) };
  if (isMissingBlogId(content)) {
    sendError(res, ApiErrorCode.BlogIdRequired);
    return;
  }

  const cfg = await getWidgetConfigParsed(shop.orgId);
  const parsed = parseBlocksInput(rawBlocks, {
    maxBlocks: cfg.max_blocks_per_content,
    maxProductsPerBlock: cfg.max_products_per_block,
  });
  if (!parsed.ok) {
    sendError(res, parsed.error);
    return;
  }

  const blocksInput = [];
  for (const block of parsed.blocks) {
    const products_cache = block.product_ids.length
      ? await fetchProductSnapshotsByIdsWithRetry(shop.token, block.product_ids)
      : [];
    blocksInput.push({ ...block, products_cache });
  }

  const before = await listBlocksForContent(shop.orgId, type, id).catch(() => []);

  try {
    const stored = await replaceBlocksForContent(shop.orgId, type, id, blocksInput, content.blogId);
    const saved = await hydrateProductsCache(shop.token, shop.orgId, stored, { repairDb: true });
    logger.info('blocks saved to DB', { org_id: shop.orgId, content_type: type, content_id: id, block_count: saved.length });

    const history = await recordBlockHistory({
      shop,
      content,
      contentTitle: String(body.content_title ?? '').trim(),
      explicitThumbnail: String(body.content_thumbnail ?? ''),
      before,
      after: saved,
    });

    const haravan =
      body.touch_haravan === false
        ? { haravan_touched: false }
        : await pushBlocksToHaravan({ req, shop, content, blocks: saved, cfg });

    noStore(res).json({
      ok: true,
      blocks: saved,
      ...haravan,
      history_events: history.events,
      history_error: history.error,
    });
  } catch (err) {
    logger('adminPostBlocks', ApiRoute.AdminBlocks, err, { org_id: shop.orgId });
    sendError(res, ApiErrorCode.InternalError);
  }
}

// ─── POST /api/admin/cleanup-orphan-blocks ──────────────────

/**
 * Quét block mồ côi của TRANG. Bài viết bị bỏ qua (DB không lưu blog_id → không gọi được Haravan);
 * adminGetBlocks tự dọn khi merchant mở bài. Tốn nhiều request Haravan → nghỉ giữa mỗi nội dung.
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
      note: 'Article: không có blog_id trong DB — mở bài trong admin để adminGetBlocks dọn orphan.',
    });
  } catch (err) {
    logger('adminCleanupOrphanBlocks', ApiRoute.AdminCleanupOrphanBlocks, err, { org_id: shop.orgId });
    sendError(res, ApiErrorCode.InternalError);
  }
}
