import { normalizeHaravanImageUrl } from '../../../shared/lib/haravanImageUrl.js';
import { productSnapshotImageUrl } from './historyThumbnail.js';
import { fetchProductSnapshotsByIds } from '../../haravan/services/products.js';
import { pickListImage } from '../../haravan/services/productSnapshot.js';
import { isEditorialContent } from '../../../shared/constants/contentType.js';
import { createOmniClient } from '../../haravan/api/client.js';
import type { WidgetContentType } from '../../../shared/types/widget.js';

/**
 * Ảnh đại diện bài viết / trang / sản phẩm đang chỉnh — không dùng SP trong block widget.
 */
export async function resolveContentRepresentativeThumbnail(
  token: string,
  contentType: WidgetContentType,
  contentId: string,
  options?: {
    explicit?: string | null;
    blogId?: string | null;
  },
): Promise<string | null> {
  const fromExplicit = normalizeHaravanImageUrl(options?.explicit);
  if (fromExplicit) return fromExplicit;

  if (contentType === 'product') {
    const snaps = await fetchProductSnapshotsByIds(token, [contentId]);
    return productSnapshotImageUrl(snaps[0]);
  }

  if (isEditorialContent(contentType)) {
    const r = await createOmniClient(token).content.get(contentType, contentId, options?.blogId ?? undefined);
    if (r.ok && r.data) return normalizeHaravanImageUrl(pickListImage(r.data));
  }

  return null;
}
