import { getSupabaseAdmin } from './client.js';

export interface WidgetEventRow {
  event_id: string;
  org_id: string;
  type: string;
  content_type: string;
  content_id: string;
  block_index: number;
  product_id: string;
  variant_id: string | null;
  quantity: number | null;
  visitor_id: string;
  render_mode: string;
  theme_family: string | null;
  source: string;
  method: string;
  occurred_at: string;
}

export async function insertWidgetEvents(rows: readonly WidgetEventRow[]): Promise<void> {
  if (rows.length === 0) return;
  const { error } = await getSupabaseAdmin()
    .from('widget_events')
    .upsert([...rows], { onConflict: 'event_id', ignoreDuplicates: true });
  if (error) throw error;
}
