import {
  OPS_FLUSH_INTERVAL_MS,
  OPS_HEARTBEAT_INTERVAL_MS,
  OPS_OUTBOX_KEEP_MS,
  OPS_SNAPSHOT_INITIAL_DELAY_MS,
  OPS_SNAPSHOT_INTERVAL_MS,
} from '../../shared/constants/opsHub.js';
import type { OpsFeedbackState } from '../../shared/types/opsHub.js';
import { purgeSentOpsOutbox } from '../db/opsOutbox.js';
import { logger } from '../lib/logger.js';
import { getOpsHubConfig } from './config.js';
import { flushOpsOutbox, sendOpsHeartbeat, sendOpsSnapshot } from './sender.js';

function guarded(name: string, task: () => Promise<void>): () => void {
  let running = false;
  return () => {
    if (running) return;
    running = true;
    void task()
      .catch((err: unknown) => logger.warn(`ops hub: ${name} failed`, { err }))
      .finally(() => {
        running = false;
      });
  };
}

export interface OpsHubScheduleOptions {
  loadFeedback?: () => Promise<OpsFeedbackState[]>;
}

export function startOpsHubSchedule({ loadFeedback = async () => [] }: OpsHubScheduleOptions = {}): () => void {
  const config = getOpsHubConfig();
  if (!config.enabled) return () => undefined;

  let lastShopCount = 0;
  const flush = guarded('flush', async () => {
    await flushOpsOutbox(config);
  });
  const heartbeat = guarded('heartbeat', async () => {
    await sendOpsHeartbeat(config, lastShopCount);
  });
  const snapshot = guarded('snapshot', async () => {
    lastShopCount = await sendOpsSnapshot(config, loadFeedback);
    await purgeSentOpsOutbox(new Date(Date.now() - OPS_OUTBOX_KEEP_MS));
  });

  const timers = [
    setInterval(flush, OPS_FLUSH_INTERVAL_MS),
    setInterval(heartbeat, OPS_HEARTBEAT_INTERVAL_MS),
    setInterval(snapshot, OPS_SNAPSHOT_INTERVAL_MS),
  ];
  const firstSnapshot = setTimeout(snapshot, OPS_SNAPSHOT_INITIAL_DELAY_MS);
  const firstHeartbeat = setTimeout(heartbeat, OPS_FLUSH_INTERVAL_MS);
  for (const timer of [...timers, firstSnapshot, firstHeartbeat]) timer.unref();

  return () => {
    timers.forEach(clearInterval);
    clearTimeout(firstSnapshot);
    clearTimeout(firstHeartbeat);
  };
}
