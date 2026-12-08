import { randomUUID } from 'node:crypto';
import {
  OPS_EVENT_BATCH_SIZE,
  OPS_OUTBOX_GIVE_UP_MS,
  OPS_RETRY_BASE_MS,
  OPS_RETRY_MAX_MS,
  OPS_SCHEMA_VERSION,
  OpsEventType,
} from '../../shared/constants/opsHub.js';
import type { OpsEvent, OpsEventsBody } from '../../shared/types/opsHub.js';
import {
  deleteOpsOutbox,
  listDueOpsOutbox,
  markOpsOutboxFailed,
  markOpsOutboxSent,
  type OpsOutboxRow,
} from '../db/opsOutbox.js';
import { logger } from '../lib/logger.js';
import type { OpsHubConfig } from './config.js';
import { OpsHubPath, postToOpsHub } from './hubClient.js';
import { type FeedbackLoader, loadAllShopStates, paginateSnapshot } from './snapshot.js';

export function retryDelayMs(attempts: number): number {
  return Math.min(OPS_RETRY_MAX_MS, OPS_RETRY_BASE_MS * 2 ** Math.max(0, attempts - 1));
}

function toEvent(row: OpsOutboxRow): OpsEvent {
  return {
    event_id: row.event_id,
    type: row.type as OpsEvent['type'],
    occurred_at: new Date(row.occurred_at).toISOString(),
    org_id: row.org_id,
    data: row.payload,
  };
}

function eventsBody(config: OpsHubConfig, events: OpsEvent[]): OpsEventsBody {
  return { schema_version: OPS_SCHEMA_VERSION, app_id: config.appId, app_version: config.appVersion, events };
}

export interface FlushResult {
  sent: number;
  failed: number;
  dropped: number;
}

export async function flushOpsOutbox(config: OpsHubConfig, now: Date = new Date()): Promise<FlushResult> {
  const due = await listDueOpsOutbox(now, OPS_EVENT_BATCH_SIZE);
  const expired = due.filter((row) => now.getTime() - new Date(row.created_at).getTime() > OPS_OUTBOX_GIVE_UP_MS);
  const sendable = due.filter((row) => !expired.includes(row));

  if (expired.length > 0) {
    await deleteOpsOutbox(expired.map((row) => row.id));
    logger.warn('ops hub: dropped events older than retry window', { count: expired.length });
  }
  if (sendable.length === 0) return { sent: 0, failed: 0, dropped: expired.length };

  const ids = sendable.map((row) => row.id);
  const result = await postToOpsHub(config, OpsHubPath.Events, eventsBody(config, sendable.map(toEvent)), now);
  if (result.ok) {
    await markOpsOutboxSent(ids, now);
    return { sent: ids.length, failed: 0, dropped: expired.length };
  }

  const attempts = Math.max(...sendable.map((row) => row.attempts)) + 1;
  await markOpsOutboxFailed(ids, attempts, new Date(now.getTime() + retryDelayMs(attempts)), result.error ?? 'unknown');
  logger.warn('ops hub: send events failed', { count: ids.length, status: result.status, error: result.error, attempts });
  return { sent: 0, failed: ids.length, dropped: expired.length };
}

export async function sendOpsHeartbeat(config: OpsHubConfig, shopCount: number, now: Date = new Date()): Promise<boolean> {
  const event: OpsEvent = {
    event_id: randomUUID(),
    type: OpsEventType.AppHeartbeat,
    occurred_at: now.toISOString(),
    org_id: null,
    data: { app_version: config.appVersion, shop_count: shopCount },
  };
  const result = await postToOpsHub(config, OpsHubPath.Events, eventsBody(config, [event]), now);
  if (!result.ok) logger.warn('ops hub: heartbeat failed', { status: result.status, error: result.error });
  return result.ok;
}

export async function sendOpsSnapshot(config: OpsHubConfig, loadFeedback: FeedbackLoader, now: Date = new Date()): Promise<number> {
  const [shops, feedback] = await Promise.all([loadAllShopStates(config, now), loadFeedback()]);
  const pages = paginateSnapshot(config, shops, feedback, now);
  for (const page of pages) {
    const result = await postToOpsHub(config, OpsHubPath.Snapshot, page, now);
    if (!result.ok) {
      logger.warn('ops hub: snapshot failed', { page: page.page, page_count: page.page_count, status: result.status, error: result.error });
      return shops.length;
    }
  }
  logger.info('ops hub: snapshot sent', { shops: shops.length, feedback: feedback.length, pages: pages.length });
  return shops.length;
}
