import { useCallback, useEffect, useRef, type RefObject } from 'react';

export function useInfiniteScroll(
  enabled: boolean,
  onLoadMore: () => void,
  hasMore: boolean,
  scrollRootRef?: RefObject<HTMLElement | null>,
) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const onLoadMoreRef = useRef(onLoadMore);
  onLoadMoreRef.current = onLoadMore;

  const cb = useCallback(() => {
    if (hasMore) onLoadMoreRef.current();
  }, [hasMore]);

  useEffect(() => {
    if (!enabled) return;
    const el = sentinelRef.current;
    if (!el) return;
    const root = scrollRootRef?.current ?? null;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) cb();
      },
      { root, rootMargin: '80px', threshold: 0 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [enabled, cb, scrollRootRef]);

  return sentinelRef;
}
