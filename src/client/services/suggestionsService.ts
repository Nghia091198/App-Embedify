import { api } from '@/client/lib/apiClient';
import { ApiRoute, buildApiPath } from '@/shared/constants/apiRoutes';
import { requiresBlogId } from '@/shared/constants/contentType';
import type { AdminContentSuggestionsResponse } from '@/shared/types/adminApi';
import type { ContentRef } from '@/shared/types/widget';

export interface GetContentSuggestionsInput {
  content: ContentRef;
  signal?: AbortSignal;
}

export function getContentSuggestions({ content, signal }: GetContentSuggestionsInput) {
  return api.get<AdminContentSuggestionsResponse>(
    buildApiPath(ApiRoute.AdminContentSuggestions, { type: content.type, id: content.id }),
    {
      query: requiresBlogId(content.type) && content.blogId ? { blog_id: content.blogId } : undefined,
      signal,
      cache: 'no-store',
    },
  );
}
