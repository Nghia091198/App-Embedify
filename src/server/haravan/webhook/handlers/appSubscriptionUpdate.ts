import type { Request } from 'express';
import { logger } from '../../../lib/logger.js';
import { getSupabaseAdmin } from '../../../db/client.js';
import { getBillingConfig } from '../../../billing/config.js';
import type { HaravanSubscriptionWebhook, NormalizedSubscription } from '../../types/index.js';
import { parseWebhookOrgIdFromRequest } from '../parseWebhookOrgId.js';
import { emitShopEvent } from '../../../opsHub/events.js';
import { OpsEventType } from '../../../../shared/constants/opsHub.js';

function normalizePayload(body: HaravanSubscriptionWebhook): NormalizedSubscription {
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
    billing_enabled: getBillingConfig().enabled,
  });

  if (!orgId) {
    logger.warn('app_subscription: missing org_id');
    return;
  }

  if (!getBillingConfig().enabled) {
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

    await emitShopEvent(OpsEventType.BillingChanged, orgId);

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
