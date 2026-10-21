import { api } from '@/client/lib/apiClient';
import { ApiRoute, buildApiPath } from '@/shared/constants/apiRoutes';
import { requiresBlogId } from '@/shared/constants/contentType';
import type { AdminBlocksResponse, SaveBlocksRequest, SaveBlocksResponse } from '@/shared/types/adminApi';
import type { ContentRef } from '@/shared/types/widget';

/** Block widget của 1 nội dung: đọc và lưu (lưu = ghi DB + đẩy lên body_html Haravan). */

export interface GetBlocksOptions {
  /**
   * Bỏ qua request GET đang chạy dở cùng URL (apiClient gộp các GET trùng).
   * Dùng sau khi lưu — request cũ có thể đã bắt đầu TRƯỚC khi lưu nên trả dữ liệu cũ.
   */
  fresh?: boolean;
}

export function getBlocks(content: ContentRef, { fresh = false }: GetBlocksOptions = {}) {
  return api.get<AdminBlocksResponse>(
    buildApiPath(ApiRoute.AdminBlocksOfContent, { contentType: content.type, contentId: content.id }),
    {
      query: requiresBlogId(content.type) && content.blogId ? { blog_id: content.blogId } : undefined,
      cache: 'no-store',
      dedupe: !fresh,
    },
  );
}

export function saveContentBlocks(request: SaveBlocksRequest) {
  return api.post<SaveBlocksResponse>(ApiRoute.AdminBlocks, request);
}
