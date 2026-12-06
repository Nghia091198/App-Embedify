import { DASHBOARD_MAX_BLOCK_ROWS } from '../../../shared/constants/dashboard.js';
import { isContentType } from '../../../shared/constants/contentType.js';
import {
  DEFAULT_SHOP_TIME_ZONE,
  TRACKING_EVENT_LOG_CONTENT_OPTIONS_MAX,
  TRACKING_EVENT_LOG_EXPORT_MAX,
  TRACKING_EVENT_LOG_PAGE_SIZE,
  TRACKING_EVENT_LOG_SEARCH_MAX_PRODUCTS,
} from '../../../shared/constants/trackingReport.js';
import type { TrackingEventLogQuery } from '../../../shared/schemas/trackingReport.js';
import type { TrackingContentOption, TrackingEventLogResponse } from '../../../shared/types/trackingReport.js';
import { listLatestContentTitles } from '../../db/widgetBlockHistory.js';
import { listDashboardBlockRows } from '../../db/widgetDashboard.js';
import {
  countWidgetEventLogByType,
  type EventLogFilter,
  listBlockContentRefs,
  listWidgetEventLog,
  type WidgetEventListRow,
} from '../../db/widgetEventsReport.js';
import { getTrackingConfig } from './config.js';
import { eventTypesOfFilter } from './loadTrackingEvents.js';
import { buildContentOptions, uniqueContentRefs } from './report/contentOptions.js';
import { buildEventItems } from './report/eventItems.js';
import { buildEventsCsv } from './report/eventsCsv.js';
import { matchProductIdsByTitle } from './report/productSearch.js';
import { EMPTY_TOTALS } from './report/summaryPayload.js';
import { type ResolvedTrackingRange, resolveTrackingRange } from './report/timeRange.js';

const EXPORT_CHUNK_ROWS = 1000;

interface LoadEventLogArgs {
  orgId: string;
  token: string;
  query: TrackingEventLogQuery;
  now?: Date;
  timeZone?: string;
}

export function parseContentFilter(raw: string | undefined): EventLogFilter['content'] {
  if (!raw) return null;
  const separatorAt = raw.indexOf(':');
  const type = raw.slice(0, separatorAt);
  const id = raw.slice(separatorAt + 1);
  return isContentType(type) && id ? { type, id } : null;
}

interface PreparedLog {
  resolved: ResolvedTrackingRange;
  filter: EventLogFilter;
  contents: TrackingContentOption[];
  matchesNothing: boolean;
}

async function prepareEventLog(args: LoadEventLogArgs, now: Date, timeZone: string): Promise<PreparedLog> {
  const { orgId, query } = args;
  const resolved = resolveTrackingRange({ range: query.range, now, timeZone });
  const refs = uniqueContentRefs(await listBlockContentRefs(orgId, DASHBOARD_MAX_BLOCK_ROWS), TRACKING_EVENT_LOG_CONTENT_OPTIONS_MAX);
  const titles = await listLatestContentTitles(
    orgId,
    refs.map((ref) => ref.content_id),
  );

  let productIds: string[] | null = null;
  if (query.q) {
    const blocks = await listDashboardBlockRows(orgId, DASHBOARD_MAX_BLOCK_ROWS);
    productIds = matchProductIdsByTitle(blocks.rows, query.q, TRACKING_EVENT_LOG_SEARCH_MAX_PRODUCTS);
  }

  return {
    resolved,
    filter: {
      orgId,
      from: resolved.from,
      to: resolved.to,
      content: parseContentFilter(query.content),
      productIds,
    },
    contents: buildContentOptions(refs, titles),
    matchesNothing: productIds !== null && productIds.length === 0,
  };
}

function baseResponse(resolved: ResolvedTrackingRange, query: TrackingEventLogQuery): Omit<TrackingEventLogResponse, 'tracking_enabled' | 'total' | 'counts' | 'items' | 'contents'> {
  return {
    range: query.range,
    time_zone: resolved.timeZone,
    from: resolved.from.toISOString(),
    to: resolved.to.toISOString(),
    page: query.page,
    page_size: TRACKING_EVENT_LOG_PAGE_SIZE,
  };
}

export async function loadTrackingEventLog(args: LoadEventLogArgs): Promise<TrackingEventLogResponse> {
  const { orgId, token, query, now = new Date(), timeZone = DEFAULT_SHOP_TIME_ZONE } = args;

  if (!getTrackingConfig().enabled) {
    const resolved = resolveTrackingRange({ range: query.range, now, timeZone });
    return { ...baseResponse(resolved, query), tracking_enabled: false, total: 0, counts: EMPTY_TOTALS, items: [], contents: [] };
  }

  const prepared = await prepareEventLog(args, now, timeZone);
  const base = baseResponse(prepared.resolved, query);
  if (prepared.matchesNothing) {
    return { ...base, tracking_enabled: true, total: 0, counts: EMPTY_TOTALS, items: [], contents: prepared.contents };
  }

  const [page, counts] = await Promise.all([
    listWidgetEventLog({
      filter: prepared.filter,
      types: eventTypesOfFilter(query.kind),
      offset: (query.page - 1) * TRACKING_EVENT_LOG_PAGE_SIZE,
      limit: TRACKING_EVENT_LOG_PAGE_SIZE,
    }),
    countWidgetEventLogByType(prepared.filter),
  ]);
  const items = await buildEventItems({ orgId, token, rows: page.rows });
  return { ...base, tracking_enabled: true, total: page.total, counts, items, contents: prepared.contents };
}

export async function loadTrackingEventLogCsv(args: LoadEventLogArgs): Promise<string> {
  const { orgId, token, query, now = new Date(), timeZone = DEFAULT_SHOP_TIME_ZONE } = args;
  if (!getTrackingConfig().enabled) return buildEventsCsv([], timeZone);

  const prepared = await prepareEventLog(args, now, timeZone);
  if (prepared.matchesNothing) return buildEventsCsv([], timeZone);

  const types = eventTypesOfFilter(query.kind);
  const rows: WidgetEventListRow[] = [];
  while (rows.length < TRACKING_EVENT_LOG_EXPORT_MAX) {
    const limit = Math.min(EXPORT_CHUNK_ROWS, TRACKING_EVENT_LOG_EXPORT_MAX - rows.length);
    const chunk = await listWidgetEventLog({ filter: prepared.filter, types, offset: rows.length, limit });
    rows.push(...chunk.rows);
    if (chunk.rows.length < limit) break;
  }
  return buildEventsCsv(await buildEventItems({ orgId, token, rows }), timeZone);
}
