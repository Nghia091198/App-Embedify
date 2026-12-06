import type { ContentType } from '../constants/contentType.js';
import type { TrackEventType, TrackMethod, TrackSource } from '../constants/tracking.js';
import type { TrackingBucket, TrackingRange } from '../constants/trackingReport.js';

export interface TrackingTotals {
  clicks: number;
  atc_direct: number;
  atc_assisted: number;
}

export interface TrackingBucketItem extends TrackingTotals {
  key: string;
}

export interface TrackingTopProduct {
  product_id: string;
  title: string | null;
  image: string | null;
  clicks: number;
  atc: number;
}

export interface TrackingTopContent {
  content_type: ContentType;
  content_id: string;
  title: string | null;
  clicks: number;
  atc: number;
}

export interface TrackingSummaryResponse {
  tracking_enabled: boolean;
  range: TrackingRange;
  bucket: TrackingBucket;
  time_zone: string;
  from: string;
  to: string;
  totals: TrackingTotals;
  previous: TrackingTotals;
  buckets: TrackingBucketItem[];
  top_products: TrackingTopProduct[];
  top_contents: TrackingTopContent[];
}

export interface TrackingEventItem {
  event_id: string;
  type: TrackEventType;
  occurred_at: string;
  clicked_at: string | null;
  source: TrackSource;
  method: TrackMethod;
  quantity: number | null;
  block_index: number;
  content_type: ContentType;
  content_id: string;
  content_title: string | null;
  content_blog_id: string | null;
  product_id: string;
  product_title: string | null;
  variant_title: string | null;
}

export interface TrackingEventsResponse {
  tracking_enabled: boolean;
  time_zone: string;
  items: TrackingEventItem[];
  next_cursor: string | null;
}

export interface TrackingContentOption {
  content_type: ContentType;
  content_id: string;
  title: string | null;
}

export interface TrackingEventLogResponse {
  tracking_enabled: boolean;
  range: TrackingRange;
  time_zone: string;
  from: string;
  to: string;
  page: number;
  page_size: number;
  total: number;
  counts: TrackingTotals;
  items: TrackingEventItem[];
  contents: TrackingContentOption[];
}
