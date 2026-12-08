import { ShopInstallChange } from '../../shared/constants/opsHub.js';
import { getSupabaseAdmin } from './client.js';

const TABLE = 'shop_installs';

export interface ShopInstallRow {
  org_id: string;
  shop_name: string | null;
  shop_domain: string | null;
  primary_domain: string | null;
  owner_email: string | null;
  tags: string[];
  installed_at: string;
  uninstalled_at: string | null;
  reinstall_count: number;
  last_active_at: string | null;
  locked_at: string | null;
  lock_reason: string | null;
  trial_ends_override: string | null;
  comped: boolean;
  comped_note: string | null;
}

export interface ShopProfile {
  shopName: string | null;
  shopDomain: string | null;
  ownerEmail: string | null;
}

export type ShopBillingPatch = Partial<Pick<ShopInstallRow, 'locked_at' | 'lock_reason' | 'trial_ends_override' | 'comped' | 'comped_note'>>;

function toRow(raw: Record<string, unknown>): ShopInstallRow {
  const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value : null);
  return {
    org_id: String(raw.org_id),
    shop_name: text(raw.shop_name),
    shop_domain: text(raw.shop_domain),
    primary_domain: text(raw.primary_domain),
    owner_email: text(raw.owner_email),
    tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
    installed_at: String(raw.installed_at),
    uninstalled_at: text(raw.uninstalled_at),
    reinstall_count: Number(raw.reinstall_count ?? 0),
    last_active_at: text(raw.last_active_at),
    locked_at: text(raw.locked_at),
    lock_reason: text(raw.lock_reason),
    trial_ends_override: text(raw.trial_ends_override),
    comped: raw.comped === true,
    comped_note: text(raw.comped_note),
  };
}

export async function getShopInstall(orgId: string): Promise<ShopInstallRow | null> {
  const { data, error } = await getSupabaseAdmin().from(TABLE).select('*').eq('org_id', orgId).maybeSingle();
  if (error) throw error;
  return data ? toRow(data as Record<string, unknown>) : null;
}

export async function listShopInstalls(): Promise<ShopInstallRow[]> {
  const { data, error } = await getSupabaseAdmin().from(TABLE).select('*').order('installed_at', { ascending: true });
  if (error) throw error;
  return (data ?? []).map((raw) => toRow(raw as Record<string, unknown>));
}

function profileChanged(row: ShopInstallRow, profile: ShopProfile): boolean {
  return (
    (profile.shopName !== null && profile.shopName !== row.shop_name) ||
    (profile.shopDomain !== null && profile.shopDomain !== row.shop_domain) ||
    (profile.ownerEmail !== null && profile.ownerEmail !== row.owner_email)
  );
}

export async function recordShopInstall(orgId: string, profile: ShopProfile, now: Date): Promise<ShopInstallChange> {
  const existing = await getShopInstall(orgId);
  const stamp = now.toISOString();
  const profileFields = {
    ...(profile.shopName !== null ? { shop_name: profile.shopName } : {}),
    ...(profile.shopDomain !== null ? { shop_domain: profile.shopDomain } : {}),
    ...(profile.ownerEmail !== null ? { owner_email: profile.ownerEmail } : {}),
  };

  if (!existing) {
    const { error } = await getSupabaseAdmin()
      .from(TABLE)
      .upsert({ org_id: orgId, ...profileFields, installed_at: stamp, last_active_at: stamp, updated_at: stamp }, { onConflict: 'org_id' });
    if (error) throw error;
    return ShopInstallChange.Installed;
  }

  const reinstalled = existing.uninstalled_at !== null;
  const changed = profileChanged(existing, profile);
  if (!reinstalled && !changed) return ShopInstallChange.Unchanged;

  const { error } = await getSupabaseAdmin()
    .from(TABLE)
    .update({
      ...profileFields,
      ...(reinstalled
        ? { installed_at: stamp, uninstalled_at: null, reinstall_count: existing.reinstall_count + 1, last_active_at: stamp }
        : {}),
      updated_at: stamp,
    })
    .eq('org_id', orgId);
  if (error) throw error;
  return reinstalled ? ShopInstallChange.Reinstalled : ShopInstallChange.ProfileChanged;
}

export async function markShopUninstalled(orgId: string, now: Date): Promise<void> {
  const stamp = now.toISOString();
  const existing = await getShopInstall(orgId);
  const { error } = existing
    ? await getSupabaseAdmin().from(TABLE).update({ uninstalled_at: stamp, updated_at: stamp }).eq('org_id', orgId)
    : await getSupabaseAdmin().from(TABLE).insert({ org_id: orgId, uninstalled_at: stamp, updated_at: stamp });
  if (error) throw error;
}

export async function touchShopActivity(orgId: string, now: Date): Promise<string | null> {
  const { data, error } = await getSupabaseAdmin().from(TABLE).select('last_active_at').eq('org_id', orgId).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const previous = typeof data.last_active_at === 'string' ? data.last_active_at : null;
  const stamp = now.toISOString();
  const { error: updateError } = await getSupabaseAdmin().from(TABLE).update({ last_active_at: stamp }).eq('org_id', orgId);
  if (updateError) throw updateError;
  return previous;
}

export async function updateShopBilling(orgId: string, patch: ShopBillingPatch, now: Date): Promise<boolean> {
  const { data, error } = await getSupabaseAdmin()
    .from(TABLE)
    .update({ ...patch, updated_at: now.toISOString() })
    .eq('org_id', orgId)
    .select('org_id');
  if (error) throw error;
  return (data ?? []).length > 0;
}
