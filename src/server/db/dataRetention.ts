import { getSupabaseAdmin } from './client.js';

const PURGE_FUNCTION = 'purge_expired_widget_data';

export interface PurgeCounts {
  widget_events: number;
  widget_block_history: number;
}

function countOf(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.trunc(n) : 0;
}

export async function purgeExpiredWidgetData(cutoff: Date, batch: number): Promise<PurgeCounts> {
  const { data, error } = await getSupabaseAdmin().rpc(PURGE_FUNCTION, {
    p_cutoff: cutoff.toISOString(),
    p_batch: batch,
  });
  if (error) throw error;
  const source = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  return { widget_events: countOf(source.widget_events), widget_block_history: countOf(source.widget_block_history) };
}
