import { useCallback } from 'react';
import { useSWRResource } from '@/client/hooks/useSWRResource';
import { sliceOf, TrackingRequestError } from '@/client/hooks/useTrackingReport';
import type { EventLogParams } from '@/client/lib/eventLogQuery';
import { getTrackingEventLog } from '@/client/services/trackingService';
import { TRACKING_REFRESH_MS } from '@/shared/constants/trackingReport';
import type { TrackingEventLogResponse } from '@/shared/types/trackingReport';

export function trackingEventLogKey(params: EventLogParams): string {
  return `tracking-event-log:${params.range}|${params.kind}|${params.content}|${params.q}|${params.page}`;
}

export function useTrackingEventLog(params: EventLogParams) {
  const { range, kind, content, q, page } = params;
  const fetchLog = useCallback(async (): Promise<TrackingEventLogResponse> => {
    const result = await getTrackingEventLog({ range, kind, content, q, page });
    if (!result.ok || !result.data) throw new TrackingRequestError(result.requestId);
    return result.data;
  }, [range, kind, content, q, page]);

  const log = useSWRResource<TrackingEventLogResponse>({
    key: trackingEventLogKey(params),
    fetcher: fetchLog,
    staleTimeMs: TRACKING_REFRESH_MS,
  });

  const reload = useCallback(() => {
    void log.revalidate({ foreground: true, force: true });
  }, [log]);

  return { log: sliceOf(log.data, log.error, log.validating), reload };
}
