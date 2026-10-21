import { resolveContentRepresentativeThumbnail } from '../widget/history/contentThumbnail.js';
import { normalizeHaravanImageUrl } from '../../shared/lib/haravanImageUrl.js';
import type { WidgetBlockHistoryItem, WidgetContentType } from '../../shared/types/widget.js';
import { listBlocksForContent } from './widgetBlocks.js';
import { requiresBlogId } from '../../shared/constants/contentType.js';

type ContentKey = `${WidgetContentType}:${string}`;

/** Bổ sung ảnh đại diện nội dung (bài / trang / SP) — không lấy từ SP trong block. */
export async function enrichBlockHistoryItems(
  orgId: string,
  items: WidgetBlockHistoryItem[],
  accessToken?: string,
): Promise<WidgetBlockHistoryItem[]> {
  if (!items.length || !accessToken) {
    return items.map((it) => ({
      ...it,
      content_thumbnail: normalizeHaravanImageUrl(it.content_thumbnail),
    }));
  }

  const thumbByContent = new Map<ContentKey, string | null>();
  const blogIdByContent = new Map<ContentKey, string | undefined>();

  const out: WidgetBlockHistoryItem[] = [];
  for (const it of items) {
    const normalized = normalizeHaravanImageUrl(it.content_thumbnail);
    if (normalized) {
      out.push({ ...it, content_thumbnail: normalized });
      continue;
    }

    const ckey = `${it.content_type}:${it.content_id}` as ContentKey;

    if (!blogIdByContent.has(ckey) && requiresBlogId(it.content_type)) {
      try {
        const blocks = await listBlocksForContent(orgId, it.content_type, it.content_id);
        blogIdByContent.set(ckey, blocks[0]?.blog_id ?? undefined);
      } catch {
        blogIdByContent.set(ckey, undefined);
      }
    }

    if (!thumbByContent.has(ckey)) {
      const thumb = await resolveContentRepresentativeThumbnail(
        accessToken,
        it.content_type,
        it.content_id,
        { blogId: blogIdByContent.get(ckey) },
      );
      thumbByContent.set(ckey, thumb);
    }

    const thumb = thumbByContent.get(ckey);
    out.push(thumb ? { ...it, content_thumbnail: thumb } : it);
  }

  return out;
}
