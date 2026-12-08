import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { withTimeout } from '@/client/lib/requestTimeout';
import { getContentSuggestions } from '@/client/services/suggestionsService';
import { SUGGESTION_DISPLAY_LIMIT, type SuggestionBasis } from '@/shared/constants/suggestions';
import type { SuggestedProduct } from '@/shared/types/adminApi';
import type { ContentRef } from '@/shared/types/widget';

export const SUGGESTIONS_TIMEOUT_MS = 30_000;
export const ANALYZING_NOTICE_DELAY_MS = 1_500;
export const PREPARING_POLL_MS = 3_000;
export const MAX_PREPARING_POLLS = 40;

export interface ProductSuggestions {
  items: SuggestedProduct[];
  basis: SuggestionBasis | null;
  loading: boolean;
  analyzing: boolean;
  failed: boolean;
  retry: () => void;
}

interface UseProductSuggestionsInput {
  enabled: boolean;
  content: ContentRef | null;
  excludeIds: ReadonlySet<string>;
  refreshKey: string;
}

interface Loaded {
  contentKey: string;
  items: SuggestedProduct[];
  basis: SuggestionBasis;
}

function contentKeyOf(content: ContentRef | null): string | null {
  return content ? `${content.type}:${content.id}:${content.blogId ?? ''}` : null;
}

export function useProductSuggestions({ enabled, content, excludeIds, refreshKey }: UseProductSuggestionsInput): ProductSuggestions {
  const contentKey = contentKeyOf(content);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [pending, setPending] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [poll, setPoll] = useState(0);
  const baseKey = contentKey === null ? null : `${contentKey}|${refreshKey}|${attempt}`;
  const requestKey = baseKey === null ? null : `${baseKey}|${poll}`;
  const startedKeyRef = useRef<string | null>(null);
  const pollsRef = useRef<{ baseKey: string | null; count: number }>({ baseKey: null, count: 0 });
  const contentRef = useRef(content);

  useEffect(() => {
    contentRef.current = content;
  });

  useEffect(() => {
    const target = contentRef.current;
    if (!enabled || !target || !contentKey || !requestKey || startedKeyRef.current === requestKey) return;
    startedKeyRef.current = requestKey;
    const ctrl = new AbortController();
    const guard = withTimeout(ctrl.signal, SUGGESTIONS_TIMEOUT_MS);
    const noticeTimer = setTimeout(() => setAnalyzing(true), ANALYZING_NOTICE_DELAY_MS);
    let pollTimer: ReturnType<typeof setTimeout> | undefined;
    let finished = false;

    setPending(true);
    setAnalyzing(false);
    setFailedKey(null);

    void (async () => {
      const r = await getContentSuggestions({ content: target, signal: guard.signal });
      guard.dispose();
      clearTimeout(noticeTimer);
      if (ctrl.signal.aborted) return;
      finished = true;
      if (r.ok && r.data?.preparing) {
        const polls = pollsRef.current.baseKey === baseKey ? pollsRef.current.count : 0;
        if (polls < MAX_PREPARING_POLLS) {
          pollsRef.current = { baseKey, count: polls + 1 };
          setAnalyzing(true);
          pollTimer = setTimeout(() => setPoll((n) => n + 1), PREPARING_POLL_MS);
          return;
        }
        setFailedKey(requestKey);
      } else if (r.ok && r.data) {
        setLoaded({ contentKey, items: r.data.items, basis: r.data.basis });
      } else {
        setFailedKey(requestKey);
      }
      setPending(false);
      setAnalyzing(false);
    })();

    return () => {
      ctrl.abort();
      clearTimeout(noticeTimer);
      clearTimeout(pollTimer);
      guard.dispose();
      if (!finished) startedKeyRef.current = null;
    };
  }, [enabled, contentKey, baseKey, requestKey]);

  const visible = loaded && loaded.contentKey === contentKey ? loaded : null;
  const items = useMemo(
    () => (visible ? visible.items.filter((entry) => !excludeIds.has(entry.product.id)).slice(0, SUGGESTION_DISPLAY_LIMIT) : []),
    [visible, excludeIds],
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const failed = !visible && failedKey !== null && failedKey === requestKey;

  return {
    items,
    basis: visible?.basis ?? null,
    loading: enabled && contentKey !== null && !visible && !failed,
    analyzing: enabled && !visible && pending && analyzing,
    failed,
    retry,
  };
}
