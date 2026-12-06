import type { ContentType } from '../../shared/constants/contentType.js';
import type { BlockStatsRow } from './widgetBlockCounts.js';
import { getSupabaseAdmin } from './client.js';

export interface DashboardBlockRow extends BlockStatsRow {
  content_type: ContentType;
  blog_id: string | null;
}

export async function listDashboardBlockRows(
  orgId: string,
  limit: number,
): Promise<{ rows: DashboardBlockRow[]; truncated: boolean }> {
  const { data, error } = await getSupabaseAdmin()
    .from('widget_blocks')
    .select('content_type, content_id, blog_id, product_ids, products_cache')
    .eq('org_id', orgId)
    .is('deleted_at', null)
    .limit(limit + 1);
  if (error) throw error;
  const all = (data ?? []) as unknown as Array<Record<string, unknown>>;
  const rows = all.slice(0, limit).map((r) => ({
    content_type: r.content_type as ContentType,
    content_id: String(r.content_id),
    blog_id: r.blog_id == null || r.blog_id === '' ? null : String(r.blog_id),
    product_ids: r.product_ids,
    products_cache: r.products_cache,
  }));
  return { rows, truncated: all.length > limit };
}
