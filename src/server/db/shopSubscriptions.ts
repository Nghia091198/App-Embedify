import { getSupabaseAdmin } from './client.js';

export interface ShopSubscriptionRow {
  plan: string;
  status: string;
  expires_at: string | null;
  raw_payload: unknown;
}

export async function getShopSubscription(orgId: string): Promise<ShopSubscriptionRow | null> {
  const { data, error } = await getSupabaseAdmin()
    .from('shop_subscriptions')
    .select('plan, status, expires_at, raw_payload')
    .eq('org_id', orgId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    plan: String(data.plan ?? ''),
    status: String(data.status ?? ''),
    expires_at: data.expires_at ? String(data.expires_at) : null,
    raw_payload: data.raw_payload ?? null,
  };
}
