import { z } from 'zod';
import {
  DEFAULT_TRACKING_EVENT_FILTER,
  DEFAULT_TRACKING_RANGE,
  TRACKING_EVENT_LOG_MAX_PAGE,
  TRACKING_EVENT_LOG_SEARCH_MAX_LENGTH,
  TRACKING_EVENTS_DEFAULT_LIMIT,
  TRACKING_EVENTS_MAX_LIMIT,
  TrackingEventFilter,
  TrackingEventLogFormat,
  TrackingRange,
} from '../constants/trackingReport.js';

const MAX_CURSOR_LENGTH = 200;

const rangeEnum = z.enum([TrackingRange.Today, TrackingRange.Week, TrackingRange.Month, TrackingRange.HalfYear]);
const filterEnum = z.enum([TrackingEventFilter.All, TrackingEventFilter.Cart, TrackingEventFilter.Click]);

export const trackingSummaryQuerySchema = z.object({
  range: rangeEnum.default(DEFAULT_TRACKING_RANGE),
});

export const trackingEventsQuerySchema = z.object({
  kind: filterEnum.default(DEFAULT_TRACKING_EVENT_FILTER),
  limit: z.coerce.number().int().min(1).max(TRACKING_EVENTS_MAX_LIMIT).default(TRACKING_EVENTS_DEFAULT_LIMIT),
  cursor: z.string().min(1).max(MAX_CURSOR_LENGTH).optional(),
});

const CONTENT_FILTER_RE = /^(article|page|product):[A-Za-z0-9_-]{1,64}$/;

export const trackingEventLogQuerySchema = z.object({
  range: rangeEnum.default(DEFAULT_TRACKING_RANGE),
  kind: filterEnum.default(DEFAULT_TRACKING_EVENT_FILTER),
  content: z.string().regex(CONTENT_FILTER_RE).optional(),
  q: z
    .string()
    .max(TRACKING_EVENT_LOG_SEARCH_MAX_LENGTH)
    .optional()
    .transform((value) => value?.trim() || undefined),
  page: z.coerce.number().int().min(1).max(TRACKING_EVENT_LOG_MAX_PAGE).default(1),
  format: z.enum([TrackingEventLogFormat.Json, TrackingEventLogFormat.Csv]).default(TrackingEventLogFormat.Json),
});

export type TrackingEventLogQuery = z.output<typeof trackingEventLogQuerySchema>;

export type TrackingSummaryQuery = z.output<typeof trackingSummaryQuerySchema>;
export type TrackingEventsQuery = z.output<typeof trackingEventsQuerySchema>;
