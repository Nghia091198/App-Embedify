import { useCallback, useEffect, useRef, useState } from 'react';
import type { HistoryFilter } from '@/client/app/historyQuery';
import { useSWRResource } from '@/client/hooks/useSWRResource';
import { mergeHistoryItems } from '@/client/lib/historyTree';
import { listHistory } from '@/client/services/historyService';
import type { AdminHistoryResponse, HistoryActor, HistoryItem } from '@/shared/types/widget';

export const HistoryPhase = {
  Loading: 'loading',
  Ready: 'ready',
  Error: 'error',
} as const;

export const HistoryMoreState = {
  Idle: 'idle',
  Loading: 'loading',
  Error: 'error',
} as const;

export type HistoryMoreState = (typeof HistoryMoreState)[keyof typeof HistoryMoreState];

export type HistoryState =
  | { phase: typeof HistoryPhase.Loading }
  | { phase: typeof HistoryPhase.Error; requestId: string | null }
  | {
      phase: typeof HistoryPhase.Ready;
      items: HistoryItem[];
      nextCursor: string | null;
      more: HistoryMoreState;
      moreRequestId: string | null;
      refreshing: boolean;
    };

export const HISTORY_KEY_PREFIX = 'history:';
export const HISTORY_STALE_MS = 5_000;

interface KeyedPage {
  key: string;
  data: AdminHistoryResponse;
}

interface ExtraPages {
  key: string;
  items: HistoryItem[];
  nextCursor: string | null;
  more: HistoryMoreState;
  moreRequestId: string | null;
}

class HistoryError extends Error {
  constructor(
    readonly key: string,
    readonly requestId: string | null,
  ) {
    super('history_failed');
  }
}

export function historyKey({ type, user, range }: HistoryFilter): string {
  return `${HISTORY_KEY_PREFIX}${JSON.stringify([type ?? null, user ?? null, range])}`;
}

export function useHistory(filter: HistoryFilter) {
  const { type, user, range } = filter;
  const key = historyKey({ type, user, range });
  const [actors, setActors] = useState<HistoryActor[]>([]);
  const [extra, setExtra] = useState<ExtraPages | null>(null);
  const moreController = useRef<AbortController | null>(null);

  const fetcher = useCallback(async (): Promise<KeyedPage> => {
    const r = await listHistory({ filter: { type, user, range } });
    if (!r.ok || !r.data) throw new HistoryError(key, r.requestId);
    return { key, data: r.data };
  }, [type, user, range, key]);

  const { data, error, validating, revalidate } = useSWRResource<KeyedPage>({
    key,
    fetcher,
    staleTimeMs: HISTORY_STALE_MS,
  });

  const first = data?.key === key ? data.data : null;

  useEffect(() => {
    if (first?.actors) setActors(first.actors);
  }, [first]);

  useEffect(() => {
    moreController.current?.abort();
    moreController.current = null;
    setExtra(null);
  }, [key]);

  const activeExtra = extra?.key === key ? extra : null;

  const loadMore = useCallback(() => {
    if (!first) return;
    const cursor = activeExtra ? activeExtra.nextCursor : first.next_cursor;
    if (!cursor || activeExtra?.more === HistoryMoreState.Loading) return;
    const requestedKey = key;
    const ctrl = new AbortController();
    moreController.current?.abort();
    moreController.current = ctrl;
    const base: ExtraPages = activeExtra ?? { key: requestedKey, items: [], nextCursor: cursor, more: HistoryMoreState.Idle, moreRequestId: null };
    setExtra({ ...base, more: HistoryMoreState.Loading, moreRequestId: null });
    void (async () => {
      const r = await listHistory({ filter: { type, user, range }, cursor, signal: ctrl.signal });
      if (ctrl.signal.aborted || r.error === 'aborted') return;
      setExtra((prev) => {
        if (prev?.key !== requestedKey) return prev;
        if (r.ok && r.data) {
          return {
            key: requestedKey,
            items: mergeHistoryItems(prev.items, r.data.items),
            nextCursor: r.data.next_cursor,
            more: HistoryMoreState.Idle,
            moreRequestId: null,
          };
        }
        return { ...prev, more: HistoryMoreState.Error, moreRequestId: r.requestId };
      });
    })();
  }, [first, activeExtra, key, type, user, range]);

  const reload = useCallback(() => {
    setExtra(null);
    void revalidate({ foreground: true, force: true });
  }, [revalidate]);

  let state: HistoryState = { phase: HistoryPhase.Loading };
  if (first) {
    state = {
      phase: HistoryPhase.Ready,
      items: activeExtra ? mergeHistoryItems(first.items, activeExtra.items) : first.items,
      nextCursor: activeExtra ? activeExtra.nextCursor : first.next_cursor,
      more: activeExtra?.more ?? HistoryMoreState.Idle,
      moreRequestId: activeExtra?.moreRequestId ?? null,
      refreshing: validating,
    };
  } else if (error instanceof HistoryError && error.key === key && !validating) {
    state = { phase: HistoryPhase.Error, requestId: error.requestId };
  }

  return { state, actors, loadMore, reload };
}
