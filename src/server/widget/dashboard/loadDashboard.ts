import {
  DASHBOARD_ATTENTION_LIMIT,
  DASHBOARD_MAX_BLOCK_ROWS,
  DASHBOARD_RECENT_LIMIT,
} from '../../../shared/constants/dashboard.js';
import type { AdminDashboardResponse } from '../../../shared/types/widget.js';
import { listHistoryPage, listLatestContentTitles } from '../../db/widgetBlockHistory.js';
import { listDashboardBlockRows } from '../../db/widgetDashboard.js';
import { toHistoryActor } from '../history/historyActor.js';
import { historyVisibleSince } from '../history/loadHistory.js';
import { buildDashboardSummary, dashboardContentKey } from './buildDashboard.js';

export async function loadDashboard(args: {
  orgId: string;
  orgName: string | null | undefined;
}): Promise<AdminDashboardResponse> {
  const { orgId, orgName } = args;
  const [blocks, history] = await Promise.all([
    listDashboardBlockRows(orgId, DASHBOARD_MAX_BLOCK_ROWS),
    listHistoryPage(orgId, { limit: DASHBOARD_RECENT_LIMIT, since: historyVisibleSince(new Date()) }),
  ]);
  const summary = buildDashboardSummary(blocks.rows, DASHBOARD_ATTENTION_LIMIT);
  const titles = await listLatestContentTitles(
    orgId,
    summary.attention.map((item) => item.content_id),
  );

  return {
    stats: summary.stats,
    attention: summary.attention.map((item) => ({
      ...item,
      title: titles.get(dashboardContentKey(item.content_type, item.content_id)) ?? null,
    })),
    recent: history.records.map(({ actor_sub, actor_name, actor_email, ...record }) => ({
      ...record,
      actor: toHistoryActor({ actor_sub, actor_name, actor_email }, orgName),
    })),
    truncated: blocks.truncated,
  };
}
