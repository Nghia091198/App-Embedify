import { TrackEventType, TrackSource } from '../constants/tracking.js';
import type { TrackingEventItem } from '../types/trackingReport.js';

export function eventKindLabel(type: TrackEventType): string {
  switch (type) {
    case TrackEventType.AtcDirect:
      return 'Thêm giỏ · trực tiếp';
    case TrackEventType.AtcAssisted:
      return 'Thêm giỏ · sau khi bấm';
    case TrackEventType.ProductClick:
      return 'Bấm xem';
    default: {
      const unhandled: never = type;
      return unhandled;
    }
  }
}

export function zonedParts(iso: string, timeZone: string, options: Intl.DateTimeFormatOptions): Record<string, string> {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return {};
  const parts: Record<string, string> = {};
  for (const part of new Intl.DateTimeFormat('en-GB', { timeZone, hourCycle: 'h23', ...options }).formatToParts(date)) {
    if (part.type !== 'literal') parts[part.type] = part.value;
  }
  return parts;
}

export function formatClock(iso: string, timeZone: string): string {
  const parts = zonedParts(iso, timeZone, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  if (!parts.hour) return '';
  return `${parts.hour}:${parts.minute}:${parts.second}`;
}

export function formatLocalDateTime(iso: string, timeZone: string): string {
  const parts = zonedParts(iso, timeZone, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  if (!parts.year) return '';
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`;
}

export function eventDetailText(item: TrackingEventItem, timeZone: string): string {
  if (item.type === TrackEventType.AtcAssisted && item.clicked_at) {
    const clock = formatClock(item.clicked_at, timeZone);
    if (clock) return `Bấm lúc ${clock}`;
  }
  return item.source === TrackSource.Quickview ? 'Trong xem nhanh' : 'Trên thẻ';
}
