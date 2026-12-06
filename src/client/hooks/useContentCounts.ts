import { useSWRResource } from '@/client/hooks/useSWRResource';
import { getContentCounts } from '@/client/services/contentsService';
import type { AdminContentCountsResponse } from '@/shared/types/adminApi';

export const CONTENT_COUNTS_KEY = 'content-counts';
export const CONTENT_COUNTS_STALE_MS = 30_000;

const fetchContentCounts = async (): Promise<AdminContentCountsResponse> => {
  const r = await getContentCounts();
  if (!r.ok || !r.data) throw new Error('content_counts_failed');
  return r.data;
};

export function useContentCounts(): AdminContentCountsResponse | undefined {
  const { data } = useSWRResource<AdminContentCountsResponse>({
    key: CONTENT_COUNTS_KEY,
    fetcher: fetchContentCounts,
    staleTimeMs: CONTENT_COUNTS_STALE_MS,
  });
  return data;
}
