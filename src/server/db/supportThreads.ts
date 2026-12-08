import { getSupabaseAdmin } from './client.js';

const TABLE = 'support_threads';

export async function findTopicIdByOrgId(orgId: string): Promise<number | null> {
  const { data, error } = await getSupabaseAdmin().from(TABLE).select('telegram_topic_id').eq('org_id', orgId).maybeSingle();
  if (error) throw error;
  return data?.telegram_topic_id == null ? null : Number(data.telegram_topic_id);
}

export async function findOrgIdByTopicId(topicId: number): Promise<string | null> {
  const { data, error } = await getSupabaseAdmin().from(TABLE).select('org_id').eq('telegram_topic_id', topicId).maybeSingle();
  if (error) throw error;
  return data?.org_id ? String(data.org_id) : null;
}

export async function saveTopicForOrg(orgId: string, topicId: number): Promise<void> {
  const { error } = await getSupabaseAdmin().from(TABLE).upsert({ org_id: orgId, telegram_topic_id: topicId }, { onConflict: 'org_id' });
  if (error) throw error;
}

export async function deleteTopicForOrg(orgId: string): Promise<void> {
  const { error } = await getSupabaseAdmin().from(TABLE).delete().eq('org_id', orgId);
  if (error) throw error;
}
