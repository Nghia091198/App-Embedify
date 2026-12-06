import { getSupabaseAdmin } from './client.js';

async function readTrialStart(orgId: string): Promise<Date | null> {
  const { data, error } = await getSupabaseAdmin().from('shop_trials').select('trial_started_at').eq('org_id', orgId).maybeSingle();
  if (error) throw error;
  return data?.trial_started_at ? new Date(String(data.trial_started_at)) : null;
}

export async function getOrCreateTrialStart(orgId: string): Promise<Date> {
  const existing = await readTrialStart(orgId);
  if (existing) return existing;

  const { error } = await getSupabaseAdmin().from('shop_trials').upsert({ org_id: orgId }, { onConflict: 'org_id', ignoreDuplicates: true });
  if (error) throw error;

  const created = await readTrialStart(orgId);
  if (!created) throw new Error('shop_trials row missing after upsert');
  return created;
}
