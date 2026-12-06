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

function blocksPath(content: ContentRef): string {
  return buildApiPath(ApiRoute.AdminContentBlocks, { type: content.type, id: content.id });
}

function blogQuery(content: ContentRef) {
  return requiresBlogId(content.type) && content.blogId ? { blog_id: content.blogId } : undefined;
}

export function getBlocks(content: ContentRef, { fresh = false }: GetBlocksOptions = {}) {
  return api.get<AdminBlocksResponse>(blocksPath(content), {
    query: blogQuery(content),
    cache: 'no-store',
    dedupe: !fresh,
  });
}

export interface SaveContentBlocksInput {
  content: ContentRef;
  body: SaveBlocksRequest;
}

export function saveContentBlocks({ content, body }: SaveContentBlocksInput) {
  return api.put<SaveBlocksResponse>(blocksPath(content), body, { query: blogQuery(content) });
}
