import { api } from '@/client/lib/apiClient';
import { ApiRoute } from '@/shared/constants/apiRoutes';
import { requiresBlogId } from '@/shared/constants/contentType';
import type { AdminConfiguredContentsPage, AdminContentDetail } from '@/shared/types/adminApi';
import type { AdminContentsResponse, ContentRef, WidgetContentType } from '@/shared/types/widget';

/** Bài viết / trang / sản phẩm Haravan cho cột "Nội dung". */

export interface ListContentsInput {
  type: WidgetContentType;
  page: number;
  q: string;
  signal?: AbortSignal;
}

export function listContents({ type, page, q, signal }: ListContentsInput) {
  return api.get<AdminContentsResponse>(ApiRoute.AdminContents, {
    query: { type, page, q },
    signal,
    cache: 'no-store',
  });
}

/** Chi tiết 1 nội dung (title, body_html…) để soạn block. */
export function getContentDetail(content: ContentRef) {
  return api.get<AdminContentDetail | null>(ApiRoute.AdminContentDetail, {
    query: {
      type: content.type,
      id: content.id,
      ...(requiresBlogId(content.type) && content.blogId ? { blog_id: content.blogId } : {}),
    },
    cache: 'no-store',
  });
}

export interface ListConfiguredContentsInput {
  type: WidgetContentType;
  page: number;
  pageSize: number;
}

/** Nội dung đã có block trong app (panel "Đã thiết lập block"). */
export function listConfiguredContents({ type, page, pageSize }: ListConfiguredContentsInput) {
  return api.get<AdminConfiguredContentsPage>(ApiRoute.AdminContentsWithBlocks, {
    query: { type, page, page_size: pageSize },
    cache: 'no-store',
  });
}
