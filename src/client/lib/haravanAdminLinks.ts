import { ContentType } from '@/shared/constants/contentType';
import type { ContentRef } from '@/shared/types/widget';

/** Admin Haravan (kênh Online Store): đường dẫn cũ `/admin/blogs/...` thường 404. */
const ADMIN_ONLINE_STORE = '/admin/sale_channels/online_store';

export interface HaravanAdminEditUrlInput {
  /** Domain shop từ shop.json (có hoặc không có `https://`). */
  shopHost: string | null | undefined;
  content: ContentRef;
}

function adminPathFor(content: ContentRef): string | null {
  switch (content.type) {
    case ContentType.Article: {
      const blogId = content.blogId?.trim();
      return blogId ? `${ADMIN_ONLINE_STORE}/blogs/${blogId}/articles/${content.id}` : null;
    }
    case ContentType.Page:
      return `${ADMIN_ONLINE_STORE}/pages/${content.id}`;
    case ContentType.Product:
      return `/admin/products/${content.id}`;
    default: {
      const unhandled: never = content.type;
      return unhandled;
    }
  }
}

/** Link mở trình sửa nội dung trên admin Haravan. Thiếu domain hoặc thiếu blog_id (bài viết) → null. */
export function buildHaravanAdminEditUrl({ shopHost, content }: HaravanAdminEditUrlInput): string | null {
  const host = shopHost?.trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
  if (!host) return null;
  const path = adminPathFor(content);
  return path ? `https://${host}${path}` : null;
}
