const CURSOR_SEPARATOR = '|';
const EVENT_ID_RE = /^[A-Za-z0-9_:-]{8,64}$/;

export interface EventCursor {
  occurredAt: string;
  eventId: string;
}

export function encodeEventCursor(cursor: EventCursor): string {
  const occurredAt = new Date(cursor.occurredAt).toISOString();
  return Buffer.from(`${occurredAt}${CURSOR_SEPARATOR}${cursor.eventId}`, 'utf8').toString('base64url');
}

export function decodeEventCursor(raw: string): EventCursor | null {
  const text = Buffer.from(raw, 'base64url').toString('utf8');
  const separatorAt = text.indexOf(CURSOR_SEPARATOR);
  if (separatorAt <= 0) return null;
  const time = new Date(text.slice(0, separatorAt));
  const eventId = text.slice(separatorAt + 1);
  if (Number.isNaN(time.getTime()) || !EVENT_ID_RE.test(eventId)) return null;
  return { occurredAt: time.toISOString(), eventId };
}
