import { formatBlockHistoryMessage } from '../../shared/lib/blockHistoryDiff.js';
import type { BlockHistoryEvent } from '../../shared/lib/blockHistoryDiff.js';
import { normalizeHaravanImageUrl } from '../../shared/lib/haravanImageUrl.js';
import { logger } from '../lib/logger.js';
import type { ProductHistoryChange, WidgetBlockHistoryItem, WidgetContentType } from '../../shared/types/widget.js';
import { getSupabaseAdmin } from './client.js';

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

function mapRow(r: Record<string, unknown>): WidgetBlockHistoryItem {
  const contentTitle = String(r.content_title ?? '');
  const action = r.action as WidgetBlockHistoryItem['action'];
  const blockLabel = String(r.block_label ?? '');
  const actorName = r.actor_name == null || r.actor_name === '' ? null : String(r.actor_name);
  const actorEmail = r.actor_email == null || r.actor_email === '' ? null : String(r.actor_email);
  return {
    id: String(r.id),
    content_type: r.content_type as WidgetContentType,
    content_id: String(r.content_id),
    content_title: contentTitle,
    action,
    block_index: Number(r.block_index),
    block_label: blockLabel,
    message: formatBlockHistoryMessage(contentTitle, action, blockLabel),
    content_thumbnail: normalizeHaravanImageUrl(
      r.content_thumbnail == null || r.content_thumbnail === '' ? null : String(r.content_thumbnail),
    ),
    actor_name: actorName,
    actor_email: actorEmail,
    product_changes: parseProductChanges(r.detail),
    created_at: String(r.created_at),
  };
}

function isMissingColumnError(error: { code?: string; message?: string } | null, pattern: RegExp): boolean {
  if (!error) return false;
  const msg = String(error.message ?? '');
  return error.code === 'PGRST204' || error.code === '42703' || pattern.test(msg);
}

export async function insertBlockHistoryEvents(
  orgId: string,
  args: {
    content_type: WidgetContentType;
    content_id: string;
    content_title: string;
    content_thumbnail?: string | null;
    actor_name?: string | null;
    actor_email?: string | null;
    events: BlockHistoryEvent[];
  },
): Promise<void> {
  if (!args.events.length) return;
  const admin = getSupabaseAdmin();
  const now = new Date().toISOString();
  const contentThumb = normalizeHaravanImageUrl(args.content_thumbnail);
  const actorName = args.actor_name?.trim() || null;
  const actorEmail = args.actor_email?.trim() || null;

  const baseRows = args.events.map((ev) => ({
    org_id: orgId,
    content_type: args.content_type,
    content_id: args.content_id,
    content_title: args.content_title.trim() || 'Nội dung',
    action: ev.action,
    block_index: ev.block_index,
    block_label: ev.block_label,
    content_thumbnail: contentThumb,
    actor_name: actorName,
    actor_email: actorEmail,
    detail: ev.product_changes ?? [],
    created_at: now,
  }));

  let rows: Record<string, unknown>[] = baseRows;
  let { error } = await admin.from('widget_block_history').insert(rows);

  const strip = (keys: string[]) => {
    rows = rows.map((row) => {
      const next = { ...row };
      for (const k of keys) delete next[k];
      return next;
    });
  };

  if (isMissingColumnError(error, /content_thumbnail/i)) {
    strip(['content_thumbnail']);
    ({ error } = await admin.from('widget_block_history').insert(rows));
    if (!error) {
      logger.warn('block-history: thiếu cột content_thumbnail — chạy migration thumbnail. Lịch sử lưu không có ảnh.', {
        org_id: orgId,
      });
    }
  }

  if (isMissingColumnError(error, /actor_name|actor_email|detail/i)) {
    strip(['actor_name', 'actor_email', 'detail']);
    ({ error } = await admin.from('widget_block_history').insert(rows));
    if (!error) {
      logger.warn('block-history: thiếu cột actor/detail — chạy sql/widget_block_history_detail.sql. Lịch sử không có chi tiết SP.', {
        org_id: orgId,
      });
    }
  }

  if (error) {
    const msg = [error.message, error.code, error.details, error.hint].filter(Boolean).join(' | ');
    throw new Error(`widget_block_history insert failed: ${msg}`);
  }
}

export async function listBlockHistory(
  orgId: string,
  opts: { limit: number; offset: number },
): Promise<{ items: WidgetBlockHistoryItem[]; total: number }> {
  const admin = getSupabaseAdmin();
  const limit = Math.min(100, Math.max(1, opts.limit | 0));
  const offset = Math.max(0, opts.offset | 0);

  const { count, error: countErr } = await admin
    .from('widget_block_history')
    .select('id', { count: 'exact', head: true })
    .eq('org_id', orgId);
  if (countErr) throw countErr;

  const { data, error } = await admin
    .from('widget_block_history')
    .select('*')
    .eq('org_id', orgId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw error;

  return {
    items: (data ?? []).map((r) => mapRow(r as Record<string, unknown>)),
    total: count ?? 0,
  };
}
