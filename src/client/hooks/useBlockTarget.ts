import { useCallback } from 'react';
import { type To, useLocation } from 'react-router';
import { applyBlockParam, carryHaravanSearch, contentEditorPath } from '@/client/app/routes';
import { canOpenContent } from '@/client/lib/historyTree';
import type { TrackingEventItem } from '@/shared/types/trackingReport';

export function useBlockTarget(): (item: TrackingEventItem) => To | null {
  const { search } = useLocation();
  return useCallback(
    (item) => {
      if (!canOpenContent(item.content_type, item.content_blog_id)) return null;
      return {
        pathname: contentEditorPath({ type: item.content_type, id: item.content_id, blogId: item.content_blog_id ?? undefined }),
        search: applyBlockParam(carryHaravanSearch(search), item.block_index + 1),
      };
    },
    [search],
  );
}
