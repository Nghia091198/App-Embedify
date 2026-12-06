import { TrackEventType } from '@/shared/constants/tracking';
import {
  DEFAULT_TRACKING_EVENT_FILTER,
  DEFAULT_TRACKING_RANGE,
  TRACKING_EVENT_FILTERS,
  TRACKING_RANGES,
  TrackingBucket,
  TrackingEventFilter,
  TrackingRange,
} from '@/shared/constants/trackingReport';
import { contentTypeLabel } from '@/shared/constants/contentType';
import { eventDetailText, eventKindLabel, formatClock, zonedParts } from '@/shared/lib/trackingLabels';
import type { TrackingEventItem, TrackingTotals } from '@/shared/types/trackingReport';

export { eventDetailText, eventKindLabel, formatClock };

const MAX_AXIS_LABELS = 8;
const PERCENT = 100;
const RATE_DECIMALS = 10;
const TODAY_LABEL = 'Hôm nay';
const YESTERDAY_LABEL = 'Hôm qua';

export function parseTrackingRange(value: string | null): TrackingRange {
  return TRACKING_RANGES.find((range) => range === value) ?? DEFAULT_TRACKING_RANGE;
}

export function parseTrackingEventFilter(value: string | null): TrackingEventFilter {
  return TRACKING_EVENT_FILTERS.find((filter) => filter === value) ?? DEFAULT_TRACKING_EVENT_FILTER;
}

export function trackingRangeLabel(range: TrackingRange): string {
  switch (range) {
    case TrackingRange.Today:
      return TODAY_LABEL;
    case TrackingRange.Week:
      return '7 ngày';
    case TrackingRange.Month:
      return '30 ngày';
    case TrackingRange.HalfYear:
      return '6 tháng';
    default: {
      const unhandled: never = range;
      return unhandled;
    }
  }
}

export function eventFilterLabel(filter: TrackingEventFilter): string {
  switch (filter) {
    case TrackingEventFilter.All:
      return 'Tất cả';
    case TrackingEventFilter.Cart:
      return 'Thêm giỏ';
    case TrackingEventFilter.Click:
      return 'Bấm xem';
    default: {
      const unhandled: never = filter;
      return unhandled;
    }
  }
}

export function cartTotal(totals: TrackingTotals): number {
  return totals.atc_direct + totals.atc_assisted;
}

export function totalsHaveData(totals: TrackingTotals): boolean {
  return totals.clicks + cartTotal(totals) > 0;
}

export function cartRatePercent(totals: TrackingTotals): number | null {
  if (totals.clicks === 0) return null;
  return Math.round((cartTotal(totals) / totals.clicks) * PERCENT * RATE_DECIMALS) / RATE_DECIMALS;
}

export function deltaPercent(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * PERCENT);
}

export function formatDelta(delta: number | null): string | null {
  if (delta === null) return null;
  return `${delta > 0 ? '+' : ''}${delta}%`;
}

export function formatRate(rate: number | null): string {
  if (rate === null) return '0%';
  return `${rate.toLocaleString('vi-VN')}%`;
}

function dayKey(iso: string, timeZone: string): string {
  const parts = zonedParts(iso, timeZone, { year: 'numeric', month: '2-digit', day: '2-digit' });
  return parts.year ? `${parts.year}-${parts.month}-${parts.day}` : '';
}

function previousDayKey(now: Date, timeZone: string): string {
  const [year = 1970, month = 1, day = 1] = dayKey(now.toISOString(), timeZone).split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
}

export function formatEventDay(iso: string, timeZone: string, now: Date): string {
  const key = dayKey(iso, timeZone);
  if (key === '') return '';
  if (key === dayKey(now.toISOString(), timeZone)) return TODAY_LABEL;
  if (key === previousDayKey(now, timeZone)) return YESTERDAY_LABEL;
  const [, month, day] = key.split('-');
  return `${day}/${month}`;
}

export function eventProductSub(item: TrackingEventItem): string {
  const parts: string[] = [];
  if (item.variant_title) parts.push(item.variant_title);
  if (item.quantity !== null && item.type !== TrackEventType.ProductClick) parts.push(`x${item.quantity}`);
  return parts.join(' · ');
}

export function eventContentSub(item: TrackingEventItem): string {
  return `Block ${item.block_index + 1} · ${contentTypeLabel(item.content_type)}`;
}

export function bucketAxisLabel(key: string, bucket: TrackingBucket, todayKey: string): string {
  const [datePart = '', timePart = ''] = key.split('T');
  const [, month = '', day = ''] = datePart.split('-');
  switch (bucket) {
    case TrackingBucket.Hour:
      return `${timePart.slice(0, 2)}h`;
    case TrackingBucket.Day:
      return datePart === todayKey ? TODAY_LABEL : `${day}/${month}`;
    case TrackingBucket.Week:
      return `${day}/${month}`;
    default: {
      const unhandled: never = bucket;
      return unhandled;
    }
  }
}

export function shouldShowAxisLabel(index: number, count: number): boolean {
  if (count <= MAX_AXIS_LABELS) return true;
  const step = Math.ceil(count / MAX_AXIS_LABELS);
  return (count - 1 - index) % step === 0;
}

export function localTodayKey(now: Date, timeZone: string): string {
  return dayKey(now.toISOString(), timeZone);
}

export function productDisplayName(title: string | null, productId: string): string {
  return title ?? `Sản phẩm #${productId}`;
}

export function contentDisplayName(title: string | null, contentId: string): string {
  return title ?? `Nội dung #${contentId}`;
}
