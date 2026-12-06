import { TRACKING_ASSISTED_SUFFIX } from '../constants/trackingReport.js';

const EVENT_ID_SEPARATOR = ':';

export function assistedEventId(clickEventId: string): string {
  return `${clickEventId}${TRACKING_ASSISTED_SUFFIX}`;
}

export function clickEventIdOf(assistedEventId: string): string | null {
  const head = assistedEventId.split(EVENT_ID_SEPARATOR)[0] ?? '';
  return head === '' ? null : head;
}
