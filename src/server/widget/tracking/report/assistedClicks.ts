import { TrackEventType } from '../../../../shared/constants/tracking.js';
import { clickEventIdOf } from '../../../../shared/lib/trackingEventIds.js';

interface EventWithId {
  event_id: string;
  type: string;
}

export function clickEventIdsOfAssisted(events: readonly EventWithId[]): string[] {
  const ids = new Set<string>();
  for (const event of events) {
    if (event.type !== TrackEventType.AtcAssisted) continue;
    const clickId = clickEventIdOf(event.event_id);
    if (clickId) ids.add(clickId);
  }
  return [...ids];
}

export function clickedAtOf(event: EventWithId, clickTimes: ReadonlyMap<string, string>): string | null {
  if (event.type !== TrackEventType.AtcAssisted) return null;
  const clickId = clickEventIdOf(event.event_id);
  return clickId ? (clickTimes.get(clickId) ?? null) : null;
}
