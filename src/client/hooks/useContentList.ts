import { useCallback } from 'react';
import { useSWRResource } from '@/client/hooks/useSWRResource';
import { listContentsByType } from '@/client/services/contentsService';
import type { AdminContentListQuery, AdminContentListResponse } from '@/shared/types/adminApi';
import type { WidgetContentType } from '@/shared/types/widget';

export const ContentListPhase = {
  Loading: 'loading',
  Ready: 'ready',
  Error: 'error',
} as const;

export type ContentListState =
  | { phase: typeof ContentListPhase.Loading }
  | { phase: typeof ContentListPhase.Ready; data: AdminContentListResponse; refreshing: boolean }
  | { phase: typeof ContentListPhase.Error; requestId: string | null };

export const CONTENT_LIST_KEY_PREFIX = 'contents:';
export const CONTENT_LIST_STALE_MS = 5_000;

interface KeyedList {
  key: string;
  data: AdminContentListResponse;
}

class ContentListError extends Error {
  constructor(
    readonly key: string,
    readonly requestId: string | null,
  ) {
    super('content_list_failed');
  }
}

interface UseContentListInput {
  type: WidgetContentType;
  query: AdminContentListQuery;
}

export function contentListKey({ type, query }: UseContentListInput): string {
  return `${CONTENT_LIST_KEY_PREFIX}${JSON.stringify([type, query.q, query.status ?? null, query.page, query.pageSize])}`;
}

const LOADING: ContentListState = { phase: ContentListPhase.Loading };

export function useContentList({ type, query }: UseContentListInput) {
  const { q, status, page, pageSize } = query;
  const key = contentListKey({ type, query: { q, status, page, pageSize } });

  const fetcher = useCallback(async (): Promise<KeyedList> => {
    const r = await listContentsByType({ type, query: { q, status, page, pageSize } });
    if (!r.ok || !r.data) throw new ContentListError(key, r.requestId);
    return { key, data: r.data };
  }, [type, q, status, page, pageSize, key]);

  const { data, error, validating, revalidate } = useSWRResource<KeyedList>({
    key,
    fetcher,
    staleTimeMs: CONTENT_LIST_STALE_MS,
  });

  const reload = useCallback(() => {
    void revalidate({ foreground: true, force: true });
  }, [revalidate]);

  let state: ContentListState = LOADING;
  if (data?.key === key) {
    state = { phase: ContentListPhase.Ready, data: data.data, refreshing: validating };
  } else if (error instanceof ContentListError && error.key === key && !validating) {
    state = { phase: ContentListPhase.Error, requestId: error.requestId };
  }

  return { state, reload };
}
