import { getSupabaseAdmin } from './client.js';
import { requiresBlogId } from '../../shared/constants/contentType.js';
import type { WidgetContentType } from '../../shared/types/widget.js';

export interface ConfiguredContentKey {
  content_id: string;
  blog_id: string | null;
  updated_at: string;
  block_count: number;
}

const MAX_KEYS_SCAN = 2000;

export async function hasConfiguredContent(
  orgId: string,
  contentType: WidgetContentType,
): Promise<boolean> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from('widget_blocks')
    .select('id')
    .eq('org_id', orgId)
    .eq('content_type', contentType)
    .is('deleted_at', null)
    .limit(1);
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}

export async function configuredBlocksByType(
  orgId: string,
): Promise<Record<WidgetContentType, boolean>> {
  const [article, page, product] = await Promise.all([
    hasConfiguredContent(orgId, 'article'),
    hasConfiguredContent(orgId, 'page'),
    hasConfiguredContent(orgId, 'product'),
  ]);
  return { article, page, product };
}

/** Gom distinct content có ≥1 block (soft-delete excluded), sort mới nhất trước. */
export async function listDistinctConfiguredContentKeys(
  orgId: string,
  contentType: WidgetContentType,
): Promise<ConfiguredContentKey[]> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from('widget_blocks')
    .select('content_id, blog_id, updated_at')
    .eq('org_id', orgId)
    .eq('content_type', contentType)
    .is('deleted_at', null)
    .order('updated_at', { ascending: false })
    .limit(MAX_KEYS_SCAN);
  if (error) throw error;

  const seen = new Map<string, ConfiguredContentKey>();
  for (const row of data ?? []) {
    const rec = row as { content_id?: unknown; blog_id?: unknown; updated_at?: unknown };
    const content_id = rec.content_id != null ? String(rec.content_id).trim() : '';
    if (!content_id) continue;
    const blog_id =
      rec.blog_id != null && String(rec.blog_id).trim() ? String(rec.blog_id).trim() : null;
    const key = requiresBlogId(contentType) ? `${content_id}:${blog_id ?? ''}` : content_id;
    const updated_at = rec.updated_at != null ? String(rec.updated_at) : '';
    const prev = seen.get(key);
    if (!prev) {
      seen.set(key, { content_id, blog_id, updated_at, block_count: 1 });
    } else {
      prev.block_count += 1;
      if (updated_at > prev.updated_at) prev.updated_at = updated_at;
    }
  }

  return [...seen.values()].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export function paginateConfiguredKeys(
  keys: ConfiguredContentKey[],
  page: number,
  pageSize: number,
): { slice: ConfiguredContentKey[]; has_more: boolean; total: number } {
  const start = (Math.max(1, page) - 1) * pageSize;
  const slice = keys.slice(start, start + pageSize);
  return {
    slice,
    has_more: keys.length > start + pageSize,
    total: keys.length,
  };
}
