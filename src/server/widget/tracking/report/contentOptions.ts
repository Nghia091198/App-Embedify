import type { ContentType } from '../../../../shared/constants/contentType.js';
import type { TrackingContentOption } from '../../../../shared/types/trackingReport.js';
import { dashboardContentKey } from '../../dashboard/buildDashboard.js';

interface ContentRef {
  content_type: ContentType;
  content_id: string;
}

export function uniqueContentRefs(rows: readonly ContentRef[], limit: number): ContentRef[] {
  const seen = new Map<string, ContentRef>();
  for (const row of rows) {
    const key = dashboardContentKey(row.content_type, row.content_id);
    if (!seen.has(key)) seen.set(key, { content_type: row.content_type, content_id: row.content_id });
    if (seen.size >= limit) break;
  }
  return [...seen.values()];
}

export function buildContentOptions(refs: readonly ContentRef[], titles: ReadonlyMap<string, string>): TrackingContentOption[] {
  return refs
    .map((ref) => ({
      content_type: ref.content_type,
      content_id: ref.content_id,
      title: titles.get(dashboardContentKey(ref.content_type, ref.content_id)) ?? null,
    }))
    .sort((a, b) => {
      if (a.title && b.title) return a.title.localeCompare(b.title, 'vi');
      if (a.title) return -1;
      if (b.title) return 1;
      return a.content_id.localeCompare(b.content_id);
    });
}
