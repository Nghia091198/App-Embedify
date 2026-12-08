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

export async function listShopSubscriptions(): Promise<Map<string, ShopSubscriptionRow>> {
  const { data, error } = await getSupabaseAdmin().from('shop_subscriptions').select('org_id, plan, status, expires_at, raw_payload');
  if (error) throw error;
  return new Map(
    (data ?? []).map((row) => [
      String(row.org_id),
      {
        plan: String(row.plan ?? ''),
        status: String(row.status ?? ''),
        expires_at: row.expires_at ? String(row.expires_at) : null,
        raw_payload: row.raw_payload ?? null,
      },
    ]),
  );
}
