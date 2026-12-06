import {
  DEFAULT_TRACKING_EVENT_FILTER,
  DEFAULT_TRACKING_RANGE,
  TRACKING_CONTENT_QUERY_KEY,
  TRACKING_EVENT_LOG_MAX_PAGE,
  TRACKING_EVENT_LOG_SEARCH_MAX_LENGTH,
  TRACKING_FILTER_QUERY_KEY,
  TRACKING_KIND_QUERY_KEY,
  TRACKING_PAGE_QUERY_KEY,
  TRACKING_RANGE_QUERY_KEY,
  TRACKING_SEARCH_QUERY_KEY,
  type TrackingEventFilter,
  type TrackingRange,
} from '@/shared/constants/trackingReport';
import { parseTrackingEventFilter, parseTrackingRange } from '@/client/lib/trackingFormat';

const CONTENT_PARAM_RE = /^(article|page|product):[A-Za-z0-9_-]{1,64}$/;
const FIRST_PAGE = 1;
const PAGE_DIGITS_RE = /^\d{1,4}$/;

export interface EventLogParams {
  range: TrackingRange;
  kind: TrackingEventFilter;
  content: string;
  q: string;
  page: number;
}

export const DEFAULT_EVENT_LOG_PARAMS: EventLogParams = {
  range: DEFAULT_TRACKING_RANGE,
  kind: DEFAULT_TRACKING_EVENT_FILTER,
  content: '',
  q: '',
  page: FIRST_PAGE,
};

function parsePage(raw: string | null): number {
  if (!raw || !PAGE_DIGITS_RE.test(raw)) return FIRST_PAGE;
  const page = Number(raw);
  return page >= FIRST_PAGE && page <= TRACKING_EVENT_LOG_MAX_PAGE ? page : FIRST_PAGE;
}

export function parseEventLogParams(search: URLSearchParams): EventLogParams {
  const content = search.get(TRACKING_CONTENT_QUERY_KEY) ?? '';
  return {
    range: parseTrackingRange(search.get(TRACKING_RANGE_QUERY_KEY)),
    kind: parseTrackingEventFilter(search.get(TRACKING_KIND_QUERY_KEY)),
    content: CONTENT_PARAM_RE.test(content) ? content : '',
    q: (search.get(TRACKING_SEARCH_QUERY_KEY) ?? '').trim().slice(0, TRACKING_EVENT_LOG_SEARCH_MAX_LENGTH),
    page: parsePage(search.get(TRACKING_PAGE_QUERY_KEY)),
  };
}

const QUERY_KEY_OF: Readonly<Record<keyof EventLogParams, string>> = {
  range: TRACKING_RANGE_QUERY_KEY,
  kind: TRACKING_KIND_QUERY_KEY,
  content: TRACKING_CONTENT_QUERY_KEY,
  q: TRACKING_SEARCH_QUERY_KEY,
  page: TRACKING_PAGE_QUERY_KEY,
};

export function nextEventLogSearch(current: URLSearchParams, change: Partial<EventLogParams>): URLSearchParams {
  const next = new URLSearchParams(current);
  const keys = Object.keys(change) as Array<keyof EventLogParams>;
  for (const key of keys) {
    const value = change[key];
    const queryKey = QUERY_KEY_OF[key];
    if (value === undefined || value === DEFAULT_EVENT_LOG_PARAMS[key]) next.delete(queryKey);
    else next.set(queryKey, String(value));
  }
  if (keys.some((key) => key !== 'page')) next.delete(TRACKING_PAGE_QUERY_KEY);
  return next;
}

export function eventLogLinkSearch(carriedSearch: string, change: Pick<EventLogParams, 'range' | 'kind'>): string {
  const carried = new URLSearchParams(carriedSearch);
  carried.delete(TRACKING_FILTER_QUERY_KEY);
  const next = nextEventLogSearch(carried, change);
  const text = next.toString();
  return text ? `?${text}` : '';
}

export function pageNumbers(page: number, totalPages: number): Array<number | 'gap'> {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);
  const wanted = new Set([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...wanted].filter((value) => value >= 1 && value <= totalPages).sort((a, b) => a - b);
  const out: Array<number | 'gap'> = [];
  for (const value of sorted) {
    const previous = out[out.length - 1];
    if (typeof previous === 'number' && value - previous > 1) out.push('gap');
    out.push(value);
  }
  return out;
}

export function totalPagesOf(total: number, pageSize: number): number {
  return pageSize > 0 ? Math.max(1, Math.ceil(total / pageSize)) : 1;
}
