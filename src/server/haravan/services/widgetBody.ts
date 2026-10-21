import { requiresBlogId } from '../../../shared/constants/contentType.js';
import {
  approximateLiquidStripHtml,
  resolveHaravanProductBodyPlainForPut,
  stripDescCheckMarkup,
} from '../../../shared/lib/haravanProductDescription.js';
import { mergeHaravanBodyWithStaticBlocksAndWidgetFrame } from '../../../shared/lib/mergeBodyForHaravan.js';
import type { WidgetBlockRow, WidgetContentType, WidgetPublicRenderFlags } from '../../../shared/types/widget.js';
import { logger } from '../../lib/logger.js';
import { createOmniClient } from '../api/client.js';

export type PushWidgetBlocksResult = { ok: true } | { ok: false; message: string };

/**
 * Ghi block vào body_html của nội dung trên Haravan:
 *   - có `appOrigin` → mỗi block là 1 placeholder, widget-snippet.js thay bằng iframe trên storefront
 *   - không có       → HTML tĩnh (fallback)
 * Đọc body hiện tại → gộp block → PUT lại nguyên object (không làm mất field khác).
 */
export async function pushWidgetBlocksToHaravanBody(
  accessToken: string,
  type: WidgetContentType,
  id: string,
  blogId: string | undefined,
  blocks: WidgetBlockRow[],
  flags: WidgetPublicRenderFlags,
  embed: { appOrigin: string; orgId: string },
): Promise<PushWidgetBlocksResult> {
  try {
    const omni = createOmniClient(accessToken);
    const current = await omni.content.get(type, id, blogId);
    if (!current.ok || !current.data) {
      if (current.error === 'invalid_input') return { ok: false, message: current.hint };
      return { ok: false, message: `get_${type}_failed:${current.status}:${current.hint}` };
    }

    const entity = current.data;
    const mergedBody = mergeHaravanBodyWithStaticBlocksAndWidgetFrame(String(entity.body_html ?? ''), blocks, {
      flags,
      appOrigin: embed.appOrigin,
      orgId: embed.orgId,
      contentType: type,
      contentId: id,
      ...(requiresBlogId(type) ? { blogId } : {}),
    });

    const payload: Record<string, unknown> = { ...entity, body_html: mergedBody };
    if (type === 'product' && approximateLiquidStripHtml(stripDescCheckMarkup(mergedBody)).length === 0) {
      // Body chỉ còn widget → theme Haravan coi mô tả là rỗng; body_plain giữ cho theme vẫn render vùng mô tả.
      const existingBodyPlain = typeof entity.body_plain === 'string' ? entity.body_plain : null;
      payload.body_plain = resolveHaravanProductBodyPlainForPut(mergedBody, existingBodyPlain);
    }

    const saved = await omni.content.update(type, id, blogId, payload);
    if (!saved.ok) return { ok: false, message: `put_${type}_failed:${saved.status}:${saved.hint}` };
    return { ok: true };
  } catch (err) {
    logger.error('push widget blocks to haravan failed', { content_type: type, content_id: id, err });
    return { ok: false, message: 'exception' };
  }
}
