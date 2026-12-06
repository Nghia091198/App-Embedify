import { PLAN_LIMITS } from '../../../shared/constants/plans.js';
import { TrackEventType } from '../../../shared/constants/tracking.js';
import { DEFAULT_SHOP_TIME_ZONE, TrackingEventFilter } from '../../../shared/constants/trackingReport.js';
import type { TrackingEventsQuery } from '../../../shared/schemas/trackingReport.js';
import type { TrackingEventsResponse } from '../../../shared/types/trackingReport.js';
import { listWidgetEvents } from '../../db/widgetEventsReport.js';
import { getTrackingConfig } from './config.js';
import { decodeEventCursor, encodeEventCursor } from './report/eventCursor.js';
import { buildEventItems } from './report/eventItems.js';

const DAY_MS = 86_400_000;

export function eventTypesOfFilter(filter: TrackingEventsQuery['kind']): TrackEventType[] {
  switch (filter) {
    case TrackingEventFilter.All:
      return [TrackEventType.ProductClick, TrackEventType.AtcDirect, TrackEventType.AtcAssisted];
    case TrackingEventFilter.Cart:
      return [TrackEventType.AtcDirect, TrackEventType.AtcAssisted];
    case TrackingEventFilter.Click:
      return [TrackEventType.ProductClick];
    default: {
      const unhandled: never = filter;
      return unhandled;
    }
  }
}

interface LoadEventsArgs {
  orgId: string;
  token: string;
  query: TrackingEventsQuery;
  now?: Date;
  timeZone?: string;
}

export type LoadEventsResult = { kind: 'ok'; body: TrackingEventsResponse } | { kind: 'bad_cursor' };

export async function loadTrackingEvents(args: LoadEventsArgs): Promise<LoadEventsResult> {
  const { orgId, token, query, now = new Date(), timeZone = DEFAULT_SHOP_TIME_ZONE } = args;

  if (!getTrackingConfig().enabled) {
    return { kind: 'ok', body: { tracking_enabled: false, time_zone: timeZone, items: [], next_cursor: null } };
  }

  const before = query.cursor ? decodeEventCursor(query.cursor) : null;
  if (query.cursor && !before) return { kind: 'bad_cursor' };

  const fetched = await listWidgetEvents({
    orgId,
    types: eventTypesOfFilter(query.kind),
    since: new Date(now.getTime() - PLAN_LIMITS.analyticsDays * DAY_MS),
    before,
    limit: query.limit + 1,
  });
  const hasMore = fetched.length > query.limit;
  const rows = fetched.slice(0, query.limit);
  const last = rows[rows.length - 1];
  const items = await buildEventItems({ orgId, token, rows });

  return {
    kind: 'ok',
    body: {
      tracking_enabled: true,
      time_zone: timeZone,
      items,
      next_cursor: hasMore && last ? encodeEventCursor({ occurredAt: last.occurred_at, eventId: last.event_id }) : null,
    },
  };
}
