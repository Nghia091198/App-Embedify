import { getSupabaseAdmin } from './client.js';

const TABLE = 'ops_outbox';

export interface OpsOutboxRow {
  id: number;
  event_id: string;
  type: string;
  org_id: string | null;
  payload: Record<string, unknown>;
  occurred_at: string;
  created_at: string;
  attempts: number;
}

export interface InsertOpsOutboxInput {
  eventId: string;
  type: string;
  orgId: string | null;
  payload: Record<string, unknown>;
  occurredAt: Date;
}

export async function insertOpsOutbox(input: InsertOpsOutboxInput): Promise<void> {
  const { error } = await getSupabaseAdmin().from(TABLE).insert({
    event_id: input.eventId,
    type: input.type,
    org_id: input.orgId,
    payload: input.payload,
    occurred_at: input.occurredAt.toISOString(),
  });
  if (error) throw error;
}

export async function listDueOpsOutbox(now: Date, limit: number): Promise<OpsOutboxRow[]> {
  const { data, error } = await getSupabaseAdmin()
    .from(TABLE)
    .select('id, event_id, type, org_id, payload, occurred_at, created_at, attempts')
    .is('sent_at', null)
    .lte('next_attempt_at', now.toISOString())
    .order('id', { ascending: true })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: Number(row.id),
    event_id: String(row.event_id),
    type: String(row.type),
    org_id: row.org_id ? String(row.org_id) : null,
    payload: (row.payload ?? {}) as Record<string, unknown>,
    occurred_at: String(row.occurred_at),
    created_at: String(row.created_at),
    attempts: Number(row.attempts ?? 0),
  }));
}

export async function markOpsOutboxSent(ids: number[], now: Date): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await getSupabaseAdmin().from(TABLE).update({ sent_at: now.toISOString(), last_error: null }).in('id', ids);
  if (error) throw error;
}

export async function markOpsOutboxFailed(ids: number[], attempts: number, nextAttemptAt: Date, lastError: string): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await getSupabaseAdmin()
    .from(TABLE)
    .update({ attempts, next_attempt_at: nextAttemptAt.toISOString(), last_error: lastError.slice(0, 500) })
    .in('id', ids);
  if (error) throw error;
}

export async function deleteOpsOutbox(ids: number[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await getSupabaseAdmin().from(TABLE).delete().in('id', ids);
  if (error) throw error;
}

export async function purgeSentOpsOutbox(before: Date): Promise<void> {
  const { error } = await getSupabaseAdmin().from(TABLE).delete().not('sent_at', 'is', null).lt('sent_at', before.toISOString());
  if (error) throw error;
}
