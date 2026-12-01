import type { ContentType } from '../../shared/constants/contentType.js';
import { getSupabaseAdmin } from './client.js';

/** Số block đang hoạt động của từng nội dung trong danh sách — 1 truy vấn cho cả trang danh sách. */
export async function countBlocksByContentIds(
  orgId: string,
  contentType: ContentType,
  contentIds: readonly string[],
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (contentIds.length === 0) return counts;
  const { data, error } = await getSupabaseAdmin()
    .from('widget_blocks')
    .select('content_id')
    .eq('org_id', orgId)
    .eq('content_type', contentType)
    .in('content_id', [...contentIds])
    .is('deleted_at', null);
  if (error) throw error;
  for (const row of (data ?? []) as Array<{ content_id: string | number }>) {
    const id = String(row.content_id);
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}
