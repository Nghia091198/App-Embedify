import { ContentType, requiresBlogId } from '../../../shared/constants/contentType.js';
import {
  approximateLiquidStripHtml,
  resolveHaravanProductBodyPlainForPut,
  stripDescCheckMarkup,
} from '../../../shared/lib/haravanProductDescription.js';
import { mergeHaravanBodyWithStaticBlocksAndWidgetFrame } from '../../../shared/lib/mergeBodyForHaravan.js';
import type { ContentRef, WidgetBlockRow, WidgetPublicRenderFlags } from '../../../shared/types/widget.js';
import { logger } from '../../lib/logger.js';
import { createOmniClient } from '../api/client.js';
import type { HrvContent } from '../types/index.js';

export interface PushWidgetBlocksInput {
  accessToken: string;
  content: ContentRef;
  blocks: WidgetBlockRow[];
  flags: WidgetPublicRenderFlags;
  /** Rỗng → ghi HTML tĩnh thay cho placeholder iframe. */
  appOrigin: string;
  orgId: string;
}

export type PushWidgetBlocksResult = { ok: true } | { ok: false; message: string };

/**
 * Body chỉ còn widget → theme Haravan coi mô tả sản phẩm là rỗng.
 * `body_plain` giữ cho theme vẫn render vùng mô tả. Chỉ áp dụng cho sản phẩm.
 */
function productBodyPlainPatch(entity: HrvContent, mergedBody: string): { body_plain?: string } {
  const merchantText = approximateLiquidStripHtml(stripDescCheckMarkup(mergedBody));
  if (merchantText.length > 0) return {};
  const existing = typeof entity.body_plain === 'string' ? entity.body_plain : null;
  return { body_plain: resolveHaravanProductBodyPlainForPut(mergedBody, existing) };
}

function extraFieldsForType(type: ContentRef['type'], entity: HrvContent, mergedBody: string): Record<string, unknown> {
  switch (type) {
    case ContentType.Product:
      return productBodyPlainPatch(entity, mergedBody);
    case ContentType.Article:
    case ContentType.Page:
      return {};
    default: {
      const unhandled: never = type;
      return unhandled;
    }
  }
}

/**
 * Ghi block vào body_html của nội dung trên Haravan:
 *   - có `appOrigin` → mỗi block là 1 placeholder, widget-snippet.js thay bằng iframe trên storefront
 *   - không có       → HTML tĩnh (fallback)
 * Đọc body hiện tại → gộp block → PUT lại nguyên object (không làm mất field khác).
 */
export async function pushWidgetBlocksToHaravanBody(input: PushWidgetBlocksInput): Promise<PushWidgetBlocksResult> {
  const { accessToken, content, blocks, flags, appOrigin, orgId } = input;
  const { type, id, blogId } = content;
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
      appOrigin,
      orgId,
      contentType: type,
      contentId: id,
      ...(requiresBlogId(type) ? { blogId } : {}),
    });

    const payload = { ...entity, body_html: mergedBody, ...extraFieldsForType(type, entity, mergedBody) };
    const saved = await omni.content.update(type, id, blogId, payload);
    if (!saved.ok) return { ok: false, message: `put_${type}_failed:${saved.status}:${saved.hint}` };
    return { ok: true };
  } catch (err) {
    logger.error('push widget blocks to haravan failed', { content_type: type, content_id: id, err });
    return { ok: false, message: 'exception' };
  }
}
