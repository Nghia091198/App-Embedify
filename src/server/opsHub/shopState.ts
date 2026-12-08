import { OpsShopStatus } from '../../shared/constants/opsHub.js';
import { PLAN_PRICE_VND, PlanStatus } from '../../shared/constants/plans.js';
import type { OpsShopState } from '../../shared/types/opsHub.js';
import type { Entitlements } from '../billing/entitlements.js';
import type { ShopInstallRow } from '../db/shopInstalls.js';

export function opsStatusOf(install: ShopInstallRow, entitlements: Entitlements): OpsShopStatus {
  if (install.uninstalled_at) return OpsShopStatus.Uninstalled;
  switch (entitlements.status) {
    case PlanStatus.Locked:
      return OpsShopStatus.Locked;
    case PlanStatus.Unlimited:
      return OpsShopStatus.Comped;
    case PlanStatus.Active:
      return OpsShopStatus.Paid;
    case PlanStatus.Trialing:
      return OpsShopStatus.Trial;
    case PlanStatus.TrialEnded:
    case PlanStatus.PlanEnded:
    case PlanStatus.PaymentFailed:
      return OpsShopStatus.Expired;
    default: {
      const unhandled: never = entitlements.status;
      return unhandled;
    }
  }
}

function adminUrlOf(shopDomain: string | null, adminAppPath: string): string | null {
  if (!shopDomain) return null;
  const host = shopDomain.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  return host ? `https://${host}${adminAppPath}` : null;
}

export interface BuildShopStateInput {
  install: ShopInstallRow;
  entitlements: Entitlements;
  adminAppPath: string;
}

export function buildShopState({ install, entitlements, adminAppPath }: BuildShopStateInput): OpsShopState {
  const status = opsStatusOf(install, entitlements);
  const paid = entitlements.status === PlanStatus.Active || entitlements.status === PlanStatus.PlanEnded || entitlements.status === PlanStatus.PaymentFailed;
  return {
    org_id: install.org_id,
    shop_name: install.shop_name,
    shop_domain: install.shop_domain,
    primary_domain: install.primary_domain,
    owner_email: install.owner_email,
    tags: install.tags,
    installed_at: install.installed_at,
    uninstalled_at: install.uninstalled_at,
    reinstall_count: install.reinstall_count,
    last_active_at: install.last_active_at,
    status,
    plan_code: entitlements.plan,
    price_vnd: status === OpsShopStatus.Paid ? PLAN_PRICE_VND : null,
    trial_ends_at: entitlements.trialStartedAt ? entitlements.expiresAt : null,
    paid_until: paid ? entitlements.expiresAt : null,
    locked_at: install.locked_at,
    lock_reason: install.lock_reason,
    comped: install.comped || status === OpsShopStatus.Comped,
    admin_url: adminUrlOf(install.shop_domain, adminAppPath),
  };
}
