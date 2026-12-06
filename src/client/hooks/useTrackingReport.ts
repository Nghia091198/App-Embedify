import { useCallback, useEffect, useRef } from 'react';
import { useSWRResource } from '@/client/hooks/useSWRResource';
import { getTrackingSummary, listTrackingEvents } from '@/client/services/trackingService';
import { TRACKING_REFRESH_MS, type TrackingEventFilter, type TrackingRange } from '@/shared/constants/trackingReport';
import type { TrackingEventsResponse, TrackingSummaryResponse } from '@/shared/types/trackingReport';

export const TrackingPhase = {
  Loading: 'loading',
  Ready: 'ready',
  Error: 'error',
} as const;

export type TrackingSlice<T> =
  | { phase: typeof TrackingPhase.Loading }
  | { phase: typeof TrackingPhase.Ready; data: T; refreshing: boolean }
  | { phase: typeof TrackingPhase.Error; requestId: string | null };

export class TrackingRequestError extends Error {
  constructor(readonly requestId: string | null) {
    super('tracking_report_failed');
  }
}

export function sliceOf<T>(data: T | undefined, error: unknown, validating: boolean): TrackingSlice<T> {
  if (data) return { phase: TrackingPhase.Ready, data, refreshing: validating };
  if (error instanceof TrackingRequestError && !validating) {
    return { phase: TrackingPhase.Error, requestId: error.requestId };
  }
  return { phase: TrackingPhase.Loading };
}

export function trackingSummaryKey(range: TrackingRange): string {
  return `tracking-summary:${range}`;
}

export function trackingEventsKey(kind: TrackingEventFilter): string {
  return `tracking-events:${kind}`;
}

export function useTrackingReport(range: TrackingRange, kind: TrackingEventFilter) {
  const fetchSummary = useCallback(async (): Promise<TrackingSummaryResponse> => {
    const result = await getTrackingSummary(range);
    if (!result.ok || !result.data) throw new TrackingRequestError(result.requestId);
    return result.data;
  }, [range]);

  const fetchEvents = useCallback(async (): Promise<TrackingEventsResponse> => {
    const result = await listTrackingEvents({ kind });
    if (!result.ok || !result.data) throw new TrackingRequestError(result.requestId);
    return result.data;
  }, [kind]);

  const summary = useSWRResource<TrackingSummaryResponse>({
    key: trackingSummaryKey(range),
    fetcher: fetchSummary,
    staleTimeMs: TRACKING_REFRESH_MS,
  });
  const events = useSWRResource<TrackingEventsResponse>({
    key: trackingEventsKey(kind),
    fetcher: fetchEvents,
    staleTimeMs: TRACKING_REFRESH_MS,
  });

  const refreshRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    refreshRef.current = () => {
      void summary.revalidate({ force: true });
      void events.revalidate({ force: true });
    };
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refreshRef.current();
    }, TRACKING_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, []);

  const reload = useCallback(() => {
    void summary.revalidate({ foreground: true, force: true });
    void events.revalidate({ foreground: true, force: true });
  }, [events, summary]);

  return {
    summary: sliceOf(summary.data, summary.error, summary.validating),
    events: sliceOf(events.data, events.error, events.validating),
    reload,
  };
}
