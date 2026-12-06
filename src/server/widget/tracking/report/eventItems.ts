import type { TrackingEventItem } from '../../../../shared/types/trackingReport.js';
import { listLatestContentTitles } from '../../../db/widgetBlockHistory.js';
import { listContentBlogIds, listEventOccurredAt, type WidgetEventListRow } from '../../../db/widgetEventsReport.js';
import { dashboardContentKey } from '../../dashboard/buildDashboard.js';
import { clickedAtOf, clickEventIdsOfAssisted } from './assistedClicks.js';
import { productLabelDeps } from './labelDeps.js';
import { resolveProductLabels } from './productLabels.js';

interface BuildEventItemsArgs {
  orgId: string;
  token: string;
  rows: readonly WidgetEventListRow[];
}

export async function buildEventItems({ orgId, token, rows }: BuildEventItemsArgs): Promise<TrackingEventItem[]> {
  const contentIds = [...new Set(rows.map((row) => row.content_id))];
  const [clickTimes, labels, titles, blogIds] = await Promise.all([
    listEventOccurredAt(orgId, clickEventIdsOfAssisted(rows)),
    resolveProductLabels({ orgId, token, productIds: rows.map((row) => row.product_id), contentIds }, productLabelDeps),
    listLatestContentTitles(orgId, contentIds),
    listContentBlogIds(orgId, contentIds),
  ]);

  return rows.map((row) => {
    const label = labels.get(row.product_id);
    const contentKey = dashboardContentKey(row.content_type, row.content_id);
    return {
      event_id: row.event_id,
      type: row.type,
      occurred_at: row.occurred_at,
      clicked_at: clickedAtOf(row, clickTimes),
      source: row.source,
      method: row.method,
      quantity: row.quantity,
      block_index: row.block_index,
      content_type: row.content_type,
      content_id: row.content_id,
      content_title: titles.get(contentKey) ?? null,
      content_blog_id: blogIds.get(contentKey) ?? null,
      product_id: row.product_id,
      product_title: label?.title ?? null,
      variant_title: row.variant_id ? (label?.variants.get(row.variant_id) ?? null) : null,
    };
  });
}
