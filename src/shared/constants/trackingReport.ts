export const TrackingRange = {
  Today: 'today',
  Week: '7d',
  Month: '30d',
  HalfYear: '6m',
} as const;

export type TrackingRange = (typeof TrackingRange)[keyof typeof TrackingRange];

export const TRACKING_RANGES: readonly TrackingRange[] = Object.values(TrackingRange);
export const DEFAULT_TRACKING_RANGE: TrackingRange = TrackingRange.Week;

export const TrackingBucket = {
  Hour: 'hour',
  Day: 'day',
  Week: 'week',
} as const;

export type TrackingBucket = (typeof TrackingBucket)[keyof typeof TrackingBucket];

export const TrackingEventFilter = {
  All: 'all',
  Cart: 'cart',
  Click: 'click',
} as const;

export type TrackingEventFilter = (typeof TrackingEventFilter)[keyof typeof TrackingEventFilter];

export const TRACKING_EVENT_FILTERS: readonly TrackingEventFilter[] = Object.values(TrackingEventFilter);
export const DEFAULT_TRACKING_EVENT_FILTER: TrackingEventFilter = TrackingEventFilter.All;

export const DEFAULT_SHOP_TIME_ZONE = 'Asia/Ho_Chi_Minh';

export const TRACKING_EVENTS_DEFAULT_LIMIT = 20;
export const TRACKING_EVENTS_MAX_LIMIT = 50;
export const TRACKING_TOP_LIMIT = 5;
export const TRACKING_HALF_YEAR_WEEKS = 26;
export const TRACKING_REFRESH_MS = 30_000;
export const TRACKING_RANGE_QUERY_KEY = 'range';
export const TRACKING_FILTER_QUERY_KEY = 'events';
export const TRACKING_ASSISTED_SUFFIX = ':a';
export const TRACKING_CONTENT_QUERY_KEY = 'content';
export const TRACKING_SEARCH_QUERY_KEY = 'q';
export const TRACKING_PAGE_QUERY_KEY = 'page';
export const TRACKING_KIND_QUERY_KEY = 'kind';
export const TRACKING_EVENT_LOG_PAGE_SIZE = 20;
export const TRACKING_EVENT_LOG_MAX_PAGE = 1000;
export const TRACKING_EVENT_LOG_EXPORT_MAX = 5000;
export const TRACKING_EVENT_LOG_CONTENT_OPTIONS_MAX = 100;
export const TRACKING_EVENT_LOG_SEARCH_MAX_LENGTH = 100;
export const TRACKING_EVENT_LOG_SEARCH_MAX_PRODUCTS = 100;

export const TrackingEventLogFormat = {
  Json: 'json',
  Csv: 'csv',
} as const;

export type TrackingEventLogFormat = (typeof TrackingEventLogFormat)[keyof typeof TrackingEventLogFormat];
