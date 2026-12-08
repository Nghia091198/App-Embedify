import { randomUUID } from 'node:crypto';
import {
  OpsEventType,
  SHOP_ACTIVITY_EVENT_INTERVAL_MS,
  SHOP_ACTIVITY_WRITE_INTERVAL_MS,
  ShopInstallChange,
} from '../../shared/constants/opsHub.js';
import type { OpsShopState } from '../../shared/types/opsHub.js';
import { entitlementsFromRecords } from '../billing/entitlements.js';
import { insertOpsOutbox } from '../db/opsOutbox.js';
import {
  getShopInstall,
  markShopUninstalled,
  recordShopInstall,
  touchShopActivity,
  type ShopProfile,
} from '../db/shopInstalls.js';
import { getShopSubscription } from '../db/shopSubscriptions.js';
import { getTrialStart } from '../db/shopTrials.js';
import { logger } from '../lib/logger.js';
import { getOpsHubConfig } from './config.js';
import { buildShopState } from './shopState.js';

const ACTIVITY_TRACKED_ORGS_MAX = 10_000;
const lastActivityWrite = new Map<string, number>();

export async function enqueueOpsEvent(type: OpsEventType, orgId: string | null, data: Record<string, unknown>, now: Date = new Date()): Promise<void> {
  if (!getOpsHubConfig().enabled) return;
  try {
    await insertOpsOutbox({ eventId: randomUUID(), type, orgId, payload: data, occurredAt: now });
  } catch (err) {
    logger.warn('ops hub: enqueue event failed', { type, org_id: orgId, err });
  }
}

export async function loadShopState(orgId: string, now: Date = new Date()): Promise<OpsShopState | null> {
  const install = await getShopInstall(orgId);
  if (!install) return null;
  const [subscription, trialStartedAt] = await Promise.all([getShopSubscription(orgId), getTrialStart(orgId)]);
  const entitlements = entitlementsFromRecords({ orgId, install, subscription, trialStartedAt, now });
  return buildShopState({ install, entitlements, adminAppPath: getOpsHubConfig().adminAppPath });
}

export async function emitShopEvent(type: OpsEventType, orgId: string, now: Date = new Date()): Promise<void> {
  if (!getOpsHubConfig().enabled) return;
  try {
    const shop = await loadShopState(orgId, now);
    if (shop) await enqueueOpsEvent(type, orgId, { shop }, now);
  } catch (err) {
    logger.warn('ops hub: build shop event failed', { type, org_id: orgId, err });
  }
}

const EVENT_BY_CHANGE: Record<ShopInstallChange, OpsEventType | null> = {
  [ShopInstallChange.Installed]: OpsEventType.ShopInstalled,
  [ShopInstallChange.Reinstalled]: OpsEventType.ShopInstalled,
  [ShopInstallChange.ProfileChanged]: OpsEventType.ShopUpdated,
  [ShopInstallChange.Unchanged]: null,
};

export async function trackShopInstall(orgId: string, profile: ShopProfile, now: Date = new Date()): Promise<void> {
  try {
    const change = await recordShopInstall(orgId, profile, now);
    const type = EVENT_BY_CHANGE[change];
    if (change !== ShopInstallChange.Unchanged) logger.info('shop install recorded', { org_id: orgId, change });
    if (type) await emitShopEvent(type, orgId, now);
  } catch (err) {
    logger.warn('track shop install failed', { org_id: orgId, err });
  }
}

export async function trackShopUninstall(orgId: string, now: Date = new Date()): Promise<void> {
  try {
    await markShopUninstalled(orgId, now);
    await emitShopEvent(OpsEventType.ShopUninstalled, orgId, now);
  } catch (err) {
    logger.warn('track shop uninstall failed', { org_id: orgId, err });
  }
}

function shouldWriteActivity(orgId: string, nowMs: number): boolean {
  const last = lastActivityWrite.get(orgId);
  if (last !== undefined && nowMs - last < SHOP_ACTIVITY_WRITE_INTERVAL_MS) return false;
  if (lastActivityWrite.size >= ACTIVITY_TRACKED_ORGS_MAX) lastActivityWrite.clear();
  lastActivityWrite.set(orgId, nowMs);
  return true;
}

export async function trackShopActivity(orgId: string, now: Date = new Date()): Promise<void> {
  if (!shouldWriteActivity(orgId, now.getTime())) return;
  try {
    const previous = await touchShopActivity(orgId, now);
    const previousMs = previous ? new Date(previous).getTime() : Number.NaN;
    const quietLongEnough = !Number.isFinite(previousMs) || now.getTime() - previousMs >= SHOP_ACTIVITY_EVENT_INTERVAL_MS;
    if (quietLongEnough) await enqueueOpsEvent(OpsEventType.ShopActivity, orgId, { last_active_at: now.toISOString() }, now);
  } catch (err) {
    logger.warn('track shop activity failed', { org_id: orgId, err });
  }
}

export function resetShopActivityThrottle(): void {
  lastActivityWrite.clear();
}
