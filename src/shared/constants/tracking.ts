export const TrackEventType = {
  ProductClick: 'product_click',
  AtcDirect: 'atc_direct',
  AtcAssisted: 'atc_assisted',
} as const;

export type TrackEventType = (typeof TrackEventType)[keyof typeof TrackEventType];

export const TrackSource = {
  Block: 'block',
  Quickview: 'quickview',
} as const;

export type TrackSource = (typeof TrackSource)[keyof typeof TrackSource];

export const TrackMethod = {
  Direct: 'direct',
  CartDiff: 'cart_diff',
  FormSubmit: 'form_submit',
  CartEvent: 'cart_event',
} as const;

export type TrackMethod = (typeof TrackMethod)[keyof typeof TrackMethod];

export const TrackRenderMode = {
  Iframe: 'iframe',
  Theme: 'theme',
} as const;

export type TrackRenderMode = (typeof TrackRenderMode)[keyof typeof TrackRenderMode];

export const TRACK_BATCH_MAX_EVENTS = 20;
export const TRACK_BODY_MAX_BYTES = 16 * 1024;
export const TRACK_RATE_LIMIT_REQUESTS = 600;
export const TRACK_RATE_LIMIT_WINDOW_MS = 60_000;
export const TRACK_CLICK_DEDUPE_MS = 1_000;
export const TRACK_INTENT_WINDOW_MS = 10_000;
export const TRACK_INTENT_VARIANT_WINDOW_MS = 60_000;
export const TRACK_INTENT_MAX = 20;
export const TRACK_PENDING_TTL_MS = 24 * 60 * 60 * 1000;
export const TRACK_PENDING_MAX = 20;
export const TRACK_OCCURRED_MAX_AGE_MS = 24 * 60 * 60 * 1000;
export const TRACK_OCCURRED_MAX_AHEAD_MS = 5 * 60 * 1000;
export const TRACK_VISITOR_STORAGE_KEY = 'wg_vid';
