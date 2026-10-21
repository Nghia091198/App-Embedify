import { isEditorialContent } from '../../../shared/constants/contentType.js';
import { waitMs } from '../../../shared/lib/hydrateBlockProductsCache.js';
import { hasHaravanWidgetMarkupInHtml } from '../../../shared/lib/mergeBodyForHaravan.js';
import type { ContentRef } from '../../../shared/types/widget.js';
import { createOmniClient } from '../../haravan/api/client.js';

/**
 * Block "mồ côi" = block còn trong DB nhưng nội dung trên Haravan đã bị xoá / làm rỗng ngoài app.
 * Chỉ áp dụng cho bài viết & trang (sản phẩm có webhook riêng).
 */

export type ContentStatus = 'exists' | 'deleted' | 'empty_body';

const ORPHAN_CHECK_ATTEMPTS = 3;
const ORPHAN_CHECK_BASE_DELAY_MS = 400;

/** body_html hiện tại trên Haravan; lỗi → null. */
export async function fetchHaravanBodyHtml(token: string, content: ContentRef): Promise<string | null> {
  try {
    const r = await createOmniClient(token).content.get(content.type, content.id, content.blogId);
    if (!r.ok) return null;
    return String(r.data?.body_html ?? '');
  } catch {
    return null;
  }
}

/**
 * Nội dung còn trên Haravan và còn body_html không. Haravan lỗi → coi như 'deleted'.
 * Lỗi bất ngờ (exception) → 'exists' để KHÔNG xoá nhầm block.
 */
export async function checkContentStatus(token: string, content: ContentRef): Promise<ContentStatus> {
  if (!isEditorialContent(content.type)) return 'exists';
  try {
    const r = await createOmniClient(token).content.get(content.type, content.id, content.blogId);
    if (!r.ok) return 'deleted';
    return String(r.data?.body_html ?? '').trim() === '' ? 'empty_body' : 'exists';
  } catch {
    return 'exists';
  }
}

/**
 * Có nên xoá block mồ côi không. Thử lại vài lần vì Haravan đôi khi trả body rỗng ngay sau khi lưu widget;
 * body vẫn còn mã widget → chắc chắn không xoá.
 */
export async function shouldDeleteOrphanBlocks(token: string, content: ContentRef): Promise<boolean> {
  for (let attempt = 1; attempt <= ORPHAN_CHECK_ATTEMPTS; attempt += 1) {
    const status = await checkContentStatus(token, content);
    if (status === 'exists') return false;
    if (status === 'deleted') return true;
    const body = await fetchHaravanBodyHtml(token, content);
    if (body != null && hasHaravanWidgetMarkupInHtml(body)) return false;
    if (attempt < ORPHAN_CHECK_ATTEMPTS) await waitMs(ORPHAN_CHECK_BASE_DELAY_MS * attempt);
  }
  return true;
}
