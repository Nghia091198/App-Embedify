import type { ContentTotals } from '../../haravan/services/contentCounts.js';

/** Đếm bài viết phải gọi Haravan cho từng blog; số tổng đổi chậm nên nhớ tạm để mở danh sách không đếm lại từ đầu. */
export const CONTENT_TOTALS_TTL_MS = 5 * 60 * 1000;

interface Entry {
  at: number;
  totals: ContentTotals;
}

const entries = new Map<string, Entry>();
const inflight = new Map<string, Promise<ContentTotals>>();

function isComplete(totals: ContentTotals): boolean {
  return Object.values(totals).every((value) => value !== null);
}

export function cachedContentTotals(orgId: string, load: () => Promise<ContentTotals>, now: () => number = Date.now): Promise<ContentTotals> {
  const entry = entries.get(orgId);
  if (entry && now() - entry.at < CONTENT_TOTALS_TTL_MS) return Promise.resolve(entry.totals);
  const running = inflight.get(orgId);
  if (running) return running;
  const loading = load()
    .then((totals) => {
      if (isComplete(totals)) entries.set(orgId, { at: now(), totals });
      return totals;
    })
    .finally(() => inflight.delete(orgId));
  inflight.set(orgId, loading);
  return loading;
}

export function clearContentTotalsCache(): void {
  entries.clear();
  inflight.clear();
}
