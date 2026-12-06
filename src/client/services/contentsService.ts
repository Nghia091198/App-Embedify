import { api } from '@/client/lib/apiClient';
import { ApiRoute, buildApiPath } from '@/shared/constants/apiRoutes';
import { requiresBlogId } from '@/shared/constants/contentType';
import type {
  AdminConfiguredContentsPage,
  AdminContentCountsResponse,
  AdminContentDetail,
  AdminContentListQuery,
  AdminContentListResponse,
} from '@/shared/types/adminApi';
import type { ContentRef, WidgetContentType } from '@/shared/types/widget';

/** Bài viết / trang / sản phẩm Haravan cho cột "Nội dung". */

export interface ListContentsByTypeInput {
  type: WidgetContentType;
  query: AdminContentListQuery;
  signal?: AbortSignal;
}

export function listContentsByType({ type, query, signal }: ListContentsByTypeInput) {
  return api.get<AdminContentListResponse>(buildApiPath(ApiRoute.AdminContentsByType, { type }), {
    query: { q: query.q, status: query.status, page: query.page, page_size: query.pageSize },
    signal,
    cache: 'no-store',
  });
}

export function getContentCounts(signal?: AbortSignal) {
  return api.get<AdminContentCountsResponse>(ApiRoute.AdminContentCounts, { signal, cache: 'no-store' });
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

/** Nội dung đã có block trong app. */
export function listConfiguredContents({ type, page, pageSize }: ListConfiguredContentsInput) {
  return api.get<AdminConfiguredContentsPage>(ApiRoute.AdminContentsWithBlocks, {
    query: { type, page, page_size: pageSize },
    cache: 'no-store',
  });
}
