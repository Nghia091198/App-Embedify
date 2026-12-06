import {
  TRACKING_HALF_YEAR_WEEKS,
  TrackingBucket,
  TrackingRange,
} from '../../../../shared/constants/trackingReport.js';

const DAY_MS = 86_400_000;
const DAYS_PER_WEEK = 7;
const DAYS_BEFORE_THIS_WEEK = (TRACKING_HALF_YEAR_WEEKS - 1) * DAYS_PER_WEEK;
const MONDAY_SHIFT = 6;
const MONTH_DAYS = 30;

interface LocalDate {
  year: number;
  month: number;
  day: number;
}

export interface ResolvedTrackingRange {
  range: TrackingRange;
  bucket: TrackingBucket;
  timeZone: string;
  from: Date;
  to: Date;
  previousFrom: Date;
  previousTo: Date;
}

interface ResolveArgs {
  range: TrackingRange;
  now: Date;
  timeZone: string;
}

function partsOf(instant: Date, timeZone: string): Record<string, number> {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts: Record<string, number> = {};
  for (const part of formatter.formatToParts(instant)) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  return parts;
}

export function localDateOf(instant: Date, timeZone: string): LocalDate {
  const parts = partsOf(instant, timeZone);
  return { year: parts.year ?? 1970, month: parts.month ?? 1, day: parts.day ?? 1 };
}

function offsetMs(instant: Date, timeZone: string): number {
  const parts = partsOf(instant, timeZone);
  const asUtc = Date.UTC(
    parts.year ?? 1970,
    (parts.month ?? 1) - 1,
    parts.day ?? 1,
    parts.hour ?? 0,
    parts.minute ?? 0,
    parts.second ?? 0,
  );
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

export function localMidnightUtc(date: LocalDate, timeZone: string): Date {
  const guess = Date.UTC(date.year, date.month - 1, date.day);
  const first = guess - offsetMs(new Date(guess), timeZone);
  return new Date(guess - offsetMs(new Date(first), timeZone));
}

function shiftDays(date: LocalDate, days: number): LocalDate {
  const shifted = new Date(Date.UTC(date.year, date.month - 1, date.day + days));
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1, day: shifted.getUTCDate() };
}

function daysBetween(from: LocalDate, to: LocalDate): number {
  const fromMs = Date.UTC(from.year, from.month - 1, from.day);
  const toMs = Date.UTC(to.year, to.month - 1, to.day);
  return Math.round((toMs - fromMs) / DAY_MS);
}

function mondayIndexOf(date: LocalDate): number {
  const weekday = new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();
  return (weekday + MONDAY_SHIFT) % DAYS_PER_WEEK;
}

function firstLocalDay(range: TrackingRange, today: LocalDate): LocalDate {
  switch (range) {
    case TrackingRange.Today:
      return today;
    case TrackingRange.Week:
      return shiftDays(today, -(DAYS_PER_WEEK - 1));
    case TrackingRange.Month:
      return shiftDays(today, -(MONTH_DAYS - 1));
    case TrackingRange.HalfYear:
      return shiftDays(today, -mondayIndexOf(today) - DAYS_BEFORE_THIS_WEEK);
    default: {
      const unhandled: never = range;
      return unhandled;
    }
  }
}

function bucketOf(range: TrackingRange): TrackingBucket {
  switch (range) {
    case TrackingRange.Today:
      return TrackingBucket.Hour;
    case TrackingRange.Week:
    case TrackingRange.Month:
      return TrackingBucket.Day;
    case TrackingRange.HalfYear:
      return TrackingBucket.Week;
    default: {
      const unhandled: never = range;
      return unhandled;
    }
  }
}

export function resolveTrackingRange({ range, now, timeZone }: ResolveArgs): ResolvedTrackingRange {
  const today = localDateOf(now, timeZone);
  const firstDay = firstLocalDay(range, today);
  const spanDays = daysBetween(firstDay, today) + 1;
  return {
    range,
    bucket: bucketOf(range),
    timeZone,
    from: localMidnightUtc(firstDay, timeZone),
    to: now,
    previousFrom: localMidnightUtc(shiftDays(firstDay, -spanDays), timeZone),
    previousTo: new Date(now.getTime() - spanDays * DAY_MS),
  };
}
