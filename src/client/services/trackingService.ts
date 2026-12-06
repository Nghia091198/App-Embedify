import { api, buildUrl } from '@/client/lib/apiClient';
import type { EventLogParams } from '@/client/lib/eventLogQuery';
import { ApiRoute } from '@/shared/constants/apiRoutes';
import { TrackingEventLogFormat, type TrackingEventFilter, type TrackingRange } from '@/shared/constants/trackingReport';
import type { TrackingEventLogResponse, TrackingEventsResponse, TrackingSummaryResponse } from '@/shared/types/trackingReport';

export function getTrackingSummary(range: TrackingRange, signal?: AbortSignal) {
  return api.get<TrackingSummaryResponse>(ApiRoute.AdminTrackingSummary, {
    query: { range },
    signal,
    cache: 'no-store',
  });
}

export interface ListTrackingEventsInput {
  kind: TrackingEventFilter;
  cursor?: string;
  limit?: number;
  signal?: AbortSignal;
}

export function listTrackingEvents({ kind, cursor, limit, signal }: ListTrackingEventsInput) {
  return api.get<TrackingEventsResponse>(ApiRoute.AdminTrackingEvents, {
    query: { kind, cursor, limit },
    signal,
    cache: 'no-store',
  });
}

function eventLogQuery(params: EventLogParams) {
  return { range: params.range, kind: params.kind, content: params.content, q: params.q };
}

export function getTrackingEventLog(params: EventLogParams, signal?: AbortSignal) {
  return api.get<TrackingEventLogResponse>(ApiRoute.AdminTrackingEventLog, {
    query: { ...eventLogQuery(params), page: params.page },
    signal,
    cache: 'no-store',
  });
}

export function trackingEventLogCsvUrl(params: EventLogParams): string {
  return buildUrl(ApiRoute.AdminTrackingEventLog, { ...eventLogQuery(params), format: TrackingEventLogFormat.Csv });
}
