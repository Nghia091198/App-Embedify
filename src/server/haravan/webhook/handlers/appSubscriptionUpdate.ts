import type { Request } from 'express';
import { logger } from '../../../lib/logger.js';
import { getSupabaseAdmin } from '../../../db/client.js';
import { WIDGET_DEFAULTS } from '../../../../shared/lib/widgetDefaults.js';
import { parseWebhookOrgIdFromRequest } from '../parseWebhookOrgId.js';

interface HaravanSubscriptionWebhook {
  org_id?: string | number;
  orgid?: string | number;
  id?: string | number;
  client_id?: string;
  created_at?: string;
  updated_at?: string;
  expired_at?: string;
  cancelled_at?: string | null;
  name?: string;
  price?: number;
  plan_id?: string;
  quantity?: number;
  status?: string;
  app_subscription?: {
    id?: string | number;
    status?: string;
    name?: string;
    created_at?: string;
    updated_at?: string;
    activated_on?: string;
    billing_on?: string;
    trial_ends_on?: string;
    expired_at?: string;
    price?: number;
  };
}

function normalizePayload(body: HaravanSubscriptionWebhook): {
  id: string | null;
  status: string;
  name: string;
  price: number | undefined;
  expired_at: string | undefined;
} {
  const nested = body.app_subscription;
  const statusRaw = String(body.status ?? nested?.status ?? 'unknown').trim().toLowerCase();
  const status = statusRaw === 'canceled' ? 'cancelled' : statusRaw;
  return {
    id:
      body.id != null
        ? String(body.id)
        : nested?.id != null
          ? String(nested.id)
          : null,
    status,
    name: String(body.name ?? nested?.name ?? 'unknown'),
    price: body.price ?? nested?.price,
    expired_at: body.expired_at ?? nested?.expired_at,
  };
}

export async function handleAppSubscriptionUpdate(req: Request): Promise<void> {
  const orgId = parseWebhookOrgIdFromRequest(req);
  const raw = req.body as HaravanSubscriptionWebhook;
  const payload = normalizePayload(raw);
  const headerSubscriptionId = req.get('X-Haravan-Subscription-Id') ?? req.get('x-haravan-subscription-id');
  const chargeId = payload.id ?? (headerSubscriptionId ? String(headerSubscriptionId).trim() : null);

  logger.info('app_subscription webhook received', {
    org_id: orgId,
    status: payload.status,
    plan: payload.name,
    price: payload.price,
    billing_enabled: WIDGET_DEFAULTS.BILLING_ENABLED,
  });

  if (!orgId) {
    logger.warn('app_subscription: missing org_id');
    return;
  }

  if (!WIDGET_DEFAULTS.BILLING_ENABLED) {
    logger.info('app_subscription: billing not enabled, skipping', { org_id: orgId });
    return;
  }

  try {
    const admin = getSupabaseAdmin();
    const status = payload.status;
    const isActive = status === 'active';
    const isCancelled = status === 'cancelled';
    const isExpired = status === 'expired';

    const paidAt = isActive ? new Date().toISOString() : null;
    const expiresAt = payload.expired_at
      ? new Date(payload.expired_at).toISOString()
      : isActive
        ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
        : null;

    await admin.from('shop_subscriptions').upsert(
      {
        org_id: orgId,
        plan: payload.name,
        status,
        paid_at: paidAt,
        expires_at: expiresAt,
        haravan_charge_id: chargeId,
        raw_payload: raw as unknown as Record<string, unknown>,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'org_id' },
    );

    logger.info('shop_subscription upserted', {
      org_id: orgId,
      status,
      expires_at: expiresAt,
      is_active: isActive,
      is_cancelled: isCancelled,
      is_expired: isExpired,
    });
  } catch (err) {
    logger.error('handleAppSubscriptionUpdate DB failed', { org_id: orgId });
    logger.error('webhook app_subscriptions/update failed', { err });
  }
}
