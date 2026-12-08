import { FeedbackStatus } from '../../shared/constants/opsHub.js';
import { getSupabaseAdmin } from './client.js';

const TABLE = 'feedback';
const COLUMNS = 'id, org_id, title, status, shop_unread, created_at, updated_at';

export interface FeedbackRow {
  id: string;
  org_id: string;
  title: string;
  status: FeedbackStatus;
  shop_unread: boolean;
  created_at: string;
  updated_at: string;
}

const STATUSES = new Set<string>(Object.values(FeedbackStatus));

function toRow(raw: Record<string, unknown>): FeedbackRow {
  const status = String(raw.status);
  return {
    id: String(raw.id),
    org_id: String(raw.org_id),
    title: String(raw.title ?? ''),
    status: STATUSES.has(status) ? (status as FeedbackStatus) : FeedbackStatus.WaitingReply,
    shop_unread: raw.shop_unread === true,
    created_at: String(raw.created_at),
    updated_at: String(raw.updated_at),
  };
}

export async function findOpenFeedback(orgId: string): Promise<FeedbackRow | null> {
  const { data, error } = await getSupabaseAdmin()
    .from(TABLE)
    .select(COLUMNS)
    .eq('org_id', orgId)
    .neq('status', FeedbackStatus.Confirmed)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data ? toRow(data as Record<string, unknown>) : null;
}

export async function getFeedback(orgId: string, feedbackId: string): Promise<FeedbackRow | null> {
  const { data, error } = await getSupabaseAdmin().from(TABLE).select(COLUMNS).eq('org_id', orgId).eq('id', feedbackId).maybeSingle();
  if (error) throw error;
  return data ? toRow(data as Record<string, unknown>) : null;
}

export async function createFeedback(orgId: string, title: string, now: Date): Promise<FeedbackRow> {
  const stamp = now.toISOString();
  const { data, error } = await getSupabaseAdmin()
    .from(TABLE)
    .insert({ org_id: orgId, title, status: FeedbackStatus.WaitingReply, created_at: stamp, updated_at: stamp })
    .select(COLUMNS)
    .single();
  if (error) throw error;
  return toRow(data as Record<string, unknown>);
}

export type FeedbackPatch = Partial<Pick<FeedbackRow, 'status' | 'shop_unread'>>;

export async function updateFeedback(feedbackId: string, patch: FeedbackPatch, now: Date): Promise<FeedbackRow> {
  const { data, error } = await getSupabaseAdmin()
    .from(TABLE)
    .update({ ...patch, updated_at: now.toISOString() })
    .eq('id', feedbackId)
    .select(COLUMNS)
    .single();
  if (error) throw error;
  return toRow(data as Record<string, unknown>);
}

export async function listFeedbackSince(since: Date): Promise<FeedbackRow[]> {
  const { data, error } = await getSupabaseAdmin()
    .from(TABLE)
    .select(COLUMNS)
    .gte('updated_at', since.toISOString())
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((raw) => toRow(raw as Record<string, unknown>));
}
