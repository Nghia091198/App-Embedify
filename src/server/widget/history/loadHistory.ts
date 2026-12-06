import { HISTORY_ACTORS_LIMIT, HISTORY_RANGE_DAYS, HistoryRange } from '../../../shared/constants/history.js';
import { MS_PER_DAY, PLAN_LIMITS } from '../../../shared/constants/plans.js';
import { encodeHistoryCursor } from '../../../shared/lib/historyCursor.js';
import type { AdminHistoryQuery } from '../../../shared/schemas/history.js';
import type { AdminHistoryResponse } from '../../../shared/types/widget.js';
import { listHistoryActors, listHistoryPage } from '../../db/widgetBlockHistory.js';
import { collectActors, parseUserFilter, toHistoryActor } from './historyActor.js';

export function historyVisibleSince(now: Date): string {
  return new Date(now.getTime() - PLAN_LIMITS.historyDays * MS_PER_DAY).toISOString();
}

export function historyRangeStart(range: HistoryRange, now: Date): string {
  if (range === HistoryRange.All) return historyVisibleSince(now);
  const days = Math.min(HISTORY_RANGE_DAYS[range], PLAN_LIMITS.historyDays);
  return new Date(now.getTime() - days * MS_PER_DAY).toISOString();
}

export async function loadHistory(args: {
  orgId: string;
  orgName: string | null | undefined;
  query: AdminHistoryQuery;
  now?: Date;
}): Promise<AdminHistoryResponse> {
  const { orgId, orgName, query } = args;
  const isFirstPage = !query.cursor;
  const now = args.now ?? new Date();

  const [page, actorRecords] = await Promise.all([
    listHistoryPage(orgId, {
      contentType: query.type,
      user: parseUserFilter(query.user),
      since: historyRangeStart(query.range, now),
      cursor: query.cursor,
      limit: query.limit,
    }),
    isFirstPage ? listHistoryActors(orgId, HISTORY_ACTORS_LIMIT, historyVisibleSince(now)) : Promise.resolve(null),
  ]);

  const last = page.records[page.records.length - 1];
  const body: AdminHistoryResponse = {
    items: page.records.map(({ actor_sub, actor_name, actor_email, ...record }) => ({
      ...record,
      actor: toHistoryActor({ actor_sub, actor_name, actor_email }, orgName),
    })),
    next_cursor: page.hasMore && last ? encodeHistoryCursor({ createdAt: last.created_at, id: last.id }) : null,
  };
  if (actorRecords) body.actors = collectActors(actorRecords, orgName);
  return body;
}
