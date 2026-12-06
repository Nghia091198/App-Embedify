import { SETTING_CHANGED_TYPE, BlockSettingField } from '../../shared/constants/history.js';
import type { BlockHistoryEvent } from '../../shared/lib/blockHistoryDiff.js';
import type { HistoryCursor } from '../../shared/lib/historyCursor.js';
import { logger } from '../lib/logger.js';
import type {
  BlockSettingChange,
  BlockSettingValue,
  ProductHistoryChange,
  WidgetBlockHistoryAction,
  WidgetContentType,
} from '../../shared/types/widget.js';
import { getSupabaseAdmin } from './client.js';

export interface HistoryRecord {
  id: string;
  content_type: WidgetContentType;
  content_id: string;
  content_blog_id: string | null;
  content_title: string;
  action: WidgetBlockHistoryAction;
  block_index: number;
  block_label: string;
  actor_sub: string | null;
  actor_name: string | null;
  actor_email: string | null;
  product_changes: ProductHistoryChange[];
  setting_changes: BlockSettingChange[];
  created_at: string;
}

export interface HistoryActorRecord {
  actor_sub: string | null;
  actor_name: string | null;
  actor_email: string | null;
}

export type HistoryUserFilter =
  | { kind: 'sub'; sub: string }
  | { kind: 'email'; email: string }
  | { kind: 'unknown' };

export interface HistoryPageQuery {
  contentType?: WidgetContentType;
  user?: HistoryUserFilter;
  since?: string;
  cursor?: HistoryCursor;
  limit: number;
}

const BASE_COLUMNS =
  'id, content_type, content_id, content_title, action, block_index, block_label, actor_name, actor_email, detail, created_at';
const ACTOR_SUB_COLUMNS = 'actor_sub, content_blog_id';
const SETTING_FIELDS: readonly string[] = Object.values(BlockSettingField);

const OPTIONAL_INSERT_COLUMNS = ['actor_sub', 'content_blog_id', 'actor_name', 'actor_email', 'detail'] as const;

function textOrNull(value: unknown): string | null {
  if (value == null) return null;
  const text = String(value);
  return text === '' ? null : text;
}

function parseProductChanges(raw: unknown): ProductHistoryChange[] {
  if (!Array.isArray(raw)) return [];
  const out: ProductHistoryChange[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const type = o.type;
    if (type !== 'product_added' && type !== 'product_removed' && type !== 'product_moved') continue;
    const product_id = String(o.product_id ?? '');
    const product_title = String(o.product_title ?? '').trim() || `Sản phẩm #${product_id}`;
    const change: ProductHistoryChange = { type, product_id, product_title };
    if (type === 'product_moved') {
      if (typeof o.from_index === 'number') change.from_index = o.from_index;
      if (typeof o.to_index === 'number') change.to_index = o.to_index;
    }
    out.push(change);
  }
  return out;
}

function settingValueOrNull(value: unknown): BlockSettingValue {
  return typeof value === 'string' || typeof value === 'number' ? value : null;
}

export function parseSettingChanges(raw: unknown): BlockSettingChange[] {
  if (!Array.isArray(raw)) return [];
  const out: BlockSettingChange[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    if (o.type !== SETTING_CHANGED_TYPE) continue;
    const field = String(o.field ?? '');
    if (!SETTING_FIELDS.includes(field)) continue;
    out.push({
      type: SETTING_CHANGED_TYPE,
      field: field as BlockSettingChange['field'],
      from: settingValueOrNull(o.from),
      to: settingValueOrNull(o.to),
    });
  }
  return out;
}

function mapRecord(r: Record<string, unknown>): HistoryRecord {
  return {
    id: String(r.id),
    content_type: r.content_type as WidgetContentType,
    content_id: String(r.content_id),
    content_blog_id: textOrNull(r.content_blog_id),
    content_title: String(r.content_title ?? ''),
    action: r.action as WidgetBlockHistoryAction,
    block_index: Number(r.block_index),
    block_label: String(r.block_label ?? ''),
    actor_sub: textOrNull(r.actor_sub),
    actor_name: textOrNull(r.actor_name),
    actor_email: textOrNull(r.actor_email),
    product_changes: parseProductChanges(r.detail),
    setting_changes: parseSettingChanges(r.detail),
    created_at: String(r.created_at),
  };
}

interface DbError {
  code?: string;
  message?: string;
}

function isMissingColumnError(error: DbError | null | undefined): boolean {
  if (!error) return false;
  return error.code === 'PGRST204' || error.code === '42703' || /column .* does not exist/i.test(String(error.message ?? ''));
}

function missingColumnToDrop(error: DbError, columns: readonly string[]): string | null {
  const message = String(error.message ?? '');
  const named = columns.find((column) => message.includes(column));
  if (named) return named;
  return columns[0] ?? null;
}

export async function insertBlockHistoryEvents(
  orgId: string,
  args: {
    content_type: WidgetContentType;
    content_id: string;
    content_blog_id?: string | null;
    content_title: string;
    actor_sub?: string | null;
    actor_name?: string | null;
    actor_email?: string | null;
    events: BlockHistoryEvent[];
  },
): Promise<void> {
  if (!args.events.length) return;
  const admin = getSupabaseAdmin();
  const now = new Date().toISOString();

  let rows: Record<string, unknown>[] = args.events.map((ev) => ({
    org_id: orgId,
    content_type: args.content_type,
    content_id: args.content_id,
    content_blog_id: args.content_blog_id?.trim() || null,
    content_title: args.content_title.trim() || 'Nội dung',
    action: ev.action,
    block_index: ev.block_index,
    block_label: ev.block_label,
    actor_sub: args.actor_sub?.trim() || null,
    actor_name: args.actor_name?.trim() || null,
    actor_email: args.actor_email?.trim() || null,
    detail: [...ev.product_changes, ...ev.setting_changes],
    created_at: now,
  }));

  const droppable: string[] = [...OPTIONAL_INSERT_COLUMNS];
  const dropped: string[] = [];
  let { error } = await admin.from('widget_block_history').insert(rows);

  while (error && isMissingColumnError(error) && droppable.length) {
    const column = missingColumnToDrop(error, droppable);
    if (!column) break;
    droppable.splice(droppable.indexOf(column), 1);
    dropped.push(column);
    rows = rows.map((row) => {
      const next = { ...row };
      delete next[column];
      return next;
    });
    ({ error } = await admin.from('widget_block_history').insert(rows));
  }

  if (error) {
    const msg = [error.message, error.code, error.details, error.hint].filter(Boolean).join(' | ');
    throw new Error(`widget_block_history insert failed: ${msg}`);
  }
  if (dropped.length) {
    logger.warn('block-history: thiếu cột trong DB, chạy migration widget_block_history_actor_blog.sql', {
      org_id: orgId,
      missing_columns: dropped.join(','),
    });
  }
}

function buildPageQuery(orgId: string, query: HistoryPageQuery, withActorSub: boolean) {
  const columns = withActorSub ? `${BASE_COLUMNS}, ${ACTOR_SUB_COLUMNS}` : BASE_COLUMNS;
  let builder = getSupabaseAdmin().from('widget_block_history').select(columns).eq('org_id', orgId);
  if (query.contentType) builder = builder.eq('content_type', query.contentType);
  if (query.since) builder = builder.gte('created_at', query.since);
  if (query.user) {
    switch (query.user.kind) {
      case 'sub':
        builder = builder.eq('actor_sub', query.user.sub);
        break;
      case 'email':
        builder = builder.eq('actor_email', query.user.email);
        if (withActorSub) builder = builder.is('actor_sub', null);
        break;
      case 'unknown':
        builder = builder.is('actor_email', null);
        if (withActorSub) builder = builder.is('actor_sub', null);
        break;
      default: {
        const unhandled: never = query.user;
        return unhandled;
      }
    }
  }
  if (query.cursor) {
    const { createdAt, id } = query.cursor;
    builder = builder.or(`created_at.lt.${createdAt},and(created_at.eq.${createdAt},id.lt.${id})`);
  }
  return builder
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(query.limit + 1);
}

export async function listHistoryPage(
  orgId: string,
  query: HistoryPageQuery,
): Promise<{ records: HistoryRecord[]; hasMore: boolean }> {
  let withActorSub = true;
  if (query.user?.kind === 'sub') {
    const probe = await buildPageQuery(orgId, query, true);
    if (probe.error && isMissingColumnError(probe.error)) return { records: [], hasMore: false };
    return toPage(probe.data, probe.error, query.limit);
  }
  let result = await buildPageQuery(orgId, query, withActorSub);
  if (result.error && isMissingColumnError(result.error)) {
    withActorSub = false;
    result = await buildPageQuery(orgId, query, withActorSub);
  }
  return toPage(result.data, result.error, query.limit);
}

function toPage(
  data: unknown,
  error: DbError | null,
  limit: number,
): { records: HistoryRecord[]; hasMore: boolean } {
  if (error) throw error;
  const rows = (Array.isArray(data) ? data : []) as Record<string, unknown>[];
  return {
    records: rows.slice(0, limit).map(mapRecord),
    hasMore: rows.length > limit,
  };
}

export async function listHistoryActors(orgId: string, limit: number, since?: string): Promise<HistoryActorRecord[]> {
  const admin = getSupabaseAdmin();
  const fetchActors = (columns: string) => {
    const base = admin.from('widget_block_history').select(columns).eq('org_id', orgId);
    return (since ? base.gte('created_at', since) : base).order('created_at', { ascending: false }).limit(limit);
  };

  let { data, error } = await fetchActors('actor_sub, actor_name, actor_email');
  if (error && isMissingColumnError(error)) {
    ({ data, error } = await fetchActors('actor_name, actor_email'));
  }
  if (error) throw error;
  return ((data ?? []) as unknown as Record<string, unknown>[]).map((r) => ({
    actor_sub: textOrNull(r.actor_sub),
    actor_name: textOrNull(r.actor_name),
    actor_email: textOrNull(r.actor_email),
  }));
}

const TITLE_ROWS_PER_CONTENT = 20;

export async function listLatestContentTitles(
  orgId: string,
  contentIds: readonly string[],
): Promise<Map<string, string>> {
  const titles = new Map<string, string>();
  if (contentIds.length === 0) return titles;
  const { data, error } = await getSupabaseAdmin()
    .from('widget_block_history')
    .select('content_type, content_id, content_title')
    .eq('org_id', orgId)
    .in('content_id', [...contentIds])
    .order('created_at', { ascending: false })
    .limit(contentIds.length * TITLE_ROWS_PER_CONTENT);
  if (error) throw error;
  for (const row of (data ?? []) as unknown as Array<Record<string, unknown>>) {
    const key = `${String(row.content_type)}:${String(row.content_id)}`;
    const title = String(row.content_title ?? '').trim();
    if (title && !titles.has(key)) titles.set(key, title);
  }
  return titles;
}
