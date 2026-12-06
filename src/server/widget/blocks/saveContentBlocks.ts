import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { ApiRoute } from '../../../shared/constants/apiRoutes.js';
import { isMissingBlogId, requiresBlogId } from '../../../shared/constants/contentType.js';
import { computeBlockSaveEvents } from '../../../shared/lib/blockHistoryDiff.js';
import { emailFromShopInfo, isHaravanServiceEmail } from '../../../shared/lib/shopInfo.js';
import type { SaveBlocksBody } from '../../../shared/schemas/blocks.js';
import type { SaveBlocksResponse } from '../../../shared/types/adminApi.js';
import type { ContentRef, WidgetBlockRow, WidgetConfigParsed } from '../../../shared/types/widget.js';
import type { ResolvedAppOrigin } from '../../config/appOrigin.js';
import { getEntitlements } from '../../billing/entitlements.js';
import { checkPlanForSave, type PlanGuardCode } from '../../billing/planGuard.js';
import { insertBlockHistoryEvents } from '../../db/widgetBlockHistory.js';
import { listBlocksForContent, replaceBlocksForContent } from '../../db/widgetBlocks.js';
import { getWidgetConfigParsed } from '../../db/widgetConfig.js';
import { fetchProductSnapshotsByIdsWithRetry } from '../../haravan/services/products.js';
import { pushWidgetBlocksToHaravanBody } from '../../haravan/services/widgetBody.js';
import type { ShopContext } from '../../hono/middleware/session.js';
import { logger } from '../../lib/logger.js';
import { publicFlags } from '../renderFlags.js';
import { parseBlocksInput } from './blockInput.js';
import { hydrateProductsCache } from './hydrateBlocksCache.js';

export interface SaveContentBlocksInput {
  shop: ShopContext;
  content: ContentRef;
  body: SaveBlocksBody;
  appOrigin: ResolvedAppOrigin;
}

export type SaveContentBlocksResult =
  | { kind: 'ok'; body: SaveBlocksResponse & { ok: true } }
  | {
      kind: 'rejected';
      code:
        | typeof ApiErrorCode.BlogIdRequired
        | typeof ApiErrorCode.TooManyBlocks
        | typeof ApiErrorCode.TooManyProducts
        | PlanGuardCode;
    };

function resolveActorEmail(session: ShopContext['session']): string | null {
  const email = session.user_email?.trim() || emailFromShopInfo(session.shop_info);
  return email && !isHaravanServiceEmail(email) ? email : null;
}
/** Ghi lịch sử (thêm/xoá/sửa block). Lỗi KHÔNG chặn việc lưu — trả về để client biết. */
async function recordBlockHistory(input: {
  shop: ShopContext;
  content: ContentRef;
  contentTitle: string;
  before: WidgetBlockRow[];
  after: WidgetBlockRow[];
}): Promise<{ events: number; error?: string }> {
  const { shop, content, contentTitle, before, after } = input;
  try {
    const events = computeBlockSaveEvents(before, after);
    await insertBlockHistoryEvents(shop.orgId, {
      content_type: content.type,
      content_id: content.id,
      content_blog_id: content.blogId,
      content_title: contentTitle,
      actor_sub: shop.session.user_sub,
      actor_name: shop.session.user_name,
      actor_email: resolveActorEmail(shop.session),
      events,
    });
    if (events.length > 0) {
      logger.info('block history written', { org_id: shop.orgId, content_id: content.id, count: events.length });
    }
    return { events: events.length };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    logger('recordBlockHistory', ApiRoute.AdminContentBlocks, err, { org_id: shop.orgId, content_id: content.id });
    return { events: 0, error };
  }
}

/** Đẩy block vào body_html trên Haravan (placeholder iframe, hoặc HTML tĩnh khi không xác định được origin app). */
async function pushBlocksToHaravan(input: {
  shop: ShopContext;
  content: ContentRef;
  blocks: WidgetBlockRow[];
  cfg: WidgetConfigParsed;
  appOrigin: ResolvedAppOrigin;
}): Promise<Pick<SaveBlocksResponse, 'haravan_touched' | 'haravan_touch_error' | 'haravan_embed'>> {
  const { shop, content, blocks, cfg, appOrigin: resolved } = input;
  const { origin: appOrigin, source } = resolved;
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
export async function saveContentBlocks({ shop, content, body, appOrigin }: SaveContentBlocksInput): Promise<SaveContentBlocksResult> {
  if (isMissingBlogId(content)) return { kind: 'rejected', code: ApiErrorCode.BlogIdRequired };
  const { type, id } = content;

  const locked = checkPlanForSave(await getEntitlements(shop.orgId));
  if (locked) return { kind: 'rejected', code: locked };

  const cfg = await getWidgetConfigParsed(shop.orgId);
  const parsed = parseBlocksInput(body.blocks, {
    maxBlocks: cfg.max_blocks_per_content,
    maxProductsPerBlock: cfg.max_products_per_block,
  });
  if (!parsed.ok) return { kind: 'rejected', code: parsed.error };

  const blocksInput = [];
  for (const block of parsed.blocks) {
    const products_cache = block.product_ids.length
      ? await fetchProductSnapshotsByIdsWithRetry(shop.token, block.product_ids)
      : [];
    blocksInput.push({ ...block, products_cache });
  }

  const previousBlocks = await listBlocksForContent(shop.orgId, type, id).catch(() => []);

  const stored = await replaceBlocksForContent(shop.orgId, type, id, blocksInput, content.blogId);
  const saved = await hydrateProductsCache(shop.token, shop.orgId, stored, { repairDb: true });
  logger.info('blocks saved to DB', { org_id: shop.orgId, content_type: type, content_id: id, block_count: saved.length });

  const history = await recordBlockHistory({
    shop,
    content,
    contentTitle: body.content_title,
    before: previousBlocks,
    after: saved,
  });

  const haravan =
    body.touch_haravan === false
      ? { haravan_touched: false }
      : await pushBlocksToHaravan({ shop, content, blocks: saved, cfg, appOrigin });

  return {
    kind: 'ok',
    body: { ok: true, blocks: saved, ...haravan, history_events: history.events, history_error: history.error },
  };
}
