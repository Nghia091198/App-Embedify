import type { ContentType } from '../../shared/constants/contentType.js';
import { TrackEventType, type TrackMethod, type TrackSource } from '../../shared/constants/tracking.js';
import type { TrackingTotals } from '../../shared/types/trackingReport.js';
import { getSupabaseAdmin } from './client.js';

const SUMMARY_FUNCTION = 'widget_events_summary';
const IN_FILTER_CHUNK = 100;

function chunksOf<T>(list: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < list.length; start += size) chunks.push(list.slice(start, start + size));
  return chunks;
}

export interface SummaryRpcArgs {
  orgId: string;
  from: Date;
  to: Date;
  timeZone: string;
  bucket: string;
  topLimit: number;
}

export async function callWidgetEventsSummary(args: SummaryRpcArgs): Promise<unknown> {
  const { data, error } = await getSupabaseAdmin().rpc(SUMMARY_FUNCTION, {
    p_org_id: args.orgId,
    p_from: args.from.toISOString(),
    p_to: args.to.toISOString(),
    p_time_zone: args.timeZone,
    p_bucket: args.bucket,
    p_top_limit: args.topLimit,
  });
  if (error) throw error;
  return data;
}

export interface WidgetEventListRow {
  event_id: string;
  type: TrackEventType;
  occurred_at: string;
  source: TrackSource;
  method: TrackMethod;
  quantity: number | null;
  block_index: number;
  content_type: ContentType;
  content_id: string;
  product_id: string;
  variant_id: string | null;
}

export interface ListWidgetEventsArgs {
  orgId: string;
  types: readonly TrackEventType[];
  since: Date;
  before: { occurredAt: string; eventId: string } | null;
  limit: number;
}

const EVENT_COLUMNS =
  'event_id, type, occurred_at, source, method, quantity, block_index, content_type, content_id, product_id, variant_id';

export async function listWidgetEvents(args: ListWidgetEventsArgs): Promise<WidgetEventListRow[]> {
  let query = getSupabaseAdmin()
    .from('widget_events')
    .select(EVENT_COLUMNS)
    .eq('org_id', args.orgId)
    .in('type', [...args.types])
    .gte('occurred_at', args.since.toISOString());
  if (args.before) {
    const { occurredAt, eventId } = args.before;
    query = query.or(`occurred_at.lt.${occurredAt},and(occurred_at.eq.${occurredAt},event_id.lt."${eventId}")`);
  }
  const { data, error } = await query
    .order('occurred_at', { ascending: false })
    .order('event_id', { ascending: false })
    .limit(args.limit);
  if (error) throw error;
  return (data ?? []) as unknown as WidgetEventListRow[];
}

export interface EventLogFilter {
  orgId: string;
  from: Date;
  to: Date;
  content: { type: ContentType; id: string } | null;
  productIds: readonly string[] | null;
}

export interface EventLogPageArgs {
  filter: EventLogFilter;
  types: readonly TrackEventType[];
  offset: number;
  limit: number;
}

export async function listWidgetEventLog(args: EventLogPageArgs): Promise<{ rows: WidgetEventListRow[]; total: number }> {
  const { filter } = args;
  let query = getSupabaseAdmin()
    .from('widget_events')
    .select(EVENT_COLUMNS, { count: 'exact' })
    .eq('org_id', filter.orgId)
    .gte('occurred_at', filter.from.toISOString())
    .lt('occurred_at', filter.to.toISOString())
    .in('type', [...args.types]);
  if (filter.content) query = query.eq('content_type', filter.content.type).eq('content_id', filter.content.id);
  if (filter.productIds) query = query.in('product_id', [...filter.productIds]);
  const { data, error, count } = await query
    .order('occurred_at', { ascending: false })
    .order('event_id', { ascending: false })
    .range(args.offset, args.offset + args.limit - 1);
  if (error) throw error;
  return { rows: (data ?? []) as unknown as WidgetEventListRow[], total: count ?? 0 };
}

async function countEventLogOfType(filter: EventLogFilter, type: TrackEventType): Promise<number> {
  let query = getSupabaseAdmin()
    .from('widget_events')
    .select('event_id', { count: 'exact', head: true })
    .eq('org_id', filter.orgId)
    .gte('occurred_at', filter.from.toISOString())
    .lt('occurred_at', filter.to.toISOString())
    .eq('type', type);
  if (filter.content) query = query.eq('content_type', filter.content.type).eq('content_id', filter.content.id);
  if (filter.productIds) query = query.in('product_id', [...filter.productIds]);
  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
}

export async function countWidgetEventLogByType(filter: EventLogFilter): Promise<TrackingTotals> {
  const [clicks, atcDirect, atcAssisted] = await Promise.all([
    countEventLogOfType(filter, TrackEventType.ProductClick),
    countEventLogOfType(filter, TrackEventType.AtcDirect),
    countEventLogOfType(filter, TrackEventType.AtcAssisted),
  ]);
  return { clicks, atc_direct: atcDirect, atc_assisted: atcAssisted };
}

export async function listEventOccurredAt(orgId: string, eventIds: readonly string[]): Promise<Map<string, string>> {
  const times = new Map<string, string>();
  const results = await Promise.all(
    chunksOf(eventIds, IN_FILTER_CHUNK).map(async (ids) => {
      const { data, error } = await getSupabaseAdmin()
        .from('widget_events')
        .select('event_id, occurred_at')
        .eq('org_id', orgId)
        .in('event_id', ids);
      if (error) throw error;
      return (data ?? []) as unknown as Array<{ event_id: string; occurred_at: string }>;
    }),
  );
  for (const row of results.flat()) times.set(row.event_id, row.occurred_at);
  return times;
}

export interface ProductCacheRow {
  content_type: string;
  content_id: string;
  products_cache: unknown;
}

export async function listProductCacheRows(orgId: string, contentIds: readonly string[]): Promise<ProductCacheRow[]> {
  const results = await Promise.all(
    chunksOf(contentIds, IN_FILTER_CHUNK).map(async (ids) => {
      const { data, error } = await getSupabaseAdmin()
        .from('widget_blocks')
        .select('content_type, content_id, products_cache')
        .eq('org_id', orgId)
        .is('deleted_at', null)
        .in('content_id', ids);
      if (error) throw error;
      return (data ?? []) as unknown as ProductCacheRow[];
    }),
  );
  return results.flat();
}

export async function listContentBlogIds(orgId: string, contentIds: readonly string[]): Promise<Map<string, string>> {
  const blogIds = new Map<string, string>();
  const results = await Promise.all(
    chunksOf(contentIds, IN_FILTER_CHUNK).map(async (ids) => {
      const { data, error } = await getSupabaseAdmin()
        .from('widget_blocks')
        .select('content_type, content_id, blog_id')
        .eq('org_id', orgId)
        .is('deleted_at', null)
        .not('blog_id', 'is', null)
        .in('content_id', ids);
      if (error) throw error;
      return (data ?? []) as unknown as Array<{ content_type: string; content_id: string; blog_id: string }>;
    }),
  );
  for (const row of results.flat()) blogIds.set(`${row.content_type}:${row.content_id}`, String(row.blog_id));
  return blogIds;
}

export async function listBlockContentRefs(orgId: string, limit: number): Promise<Array<{ content_type: ContentType; content_id: string }>> {
  const { data, error } = await getSupabaseAdmin()
    .from('widget_blocks')
    .select('content_type, content_id')
    .eq('org_id', orgId)
    .is('deleted_at', null)
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as Array<{ content_type: ContentType; content_id: string }>;
}
