import { DATA_RETENTION_DAYS, MS_PER_DAY } from '../../shared/constants/plans.js';
import { type PurgeCounts, purgeExpiredWidgetData } from '../db/dataRetention.js';
import { logger } from '../lib/logger.js';

export const PURGE_BATCH_ROWS = 5000;
export const PURGE_MAX_ROUNDS = 200;
export const PURGE_INITIAL_DELAY_MS = 5 * 60 * 1000;
export const PURGE_INTERVAL_MS = MS_PER_DAY;

const ENV_KEY = 'DATA_PURGE_ENABLED';
const DISABLED_VALUE = 'false';

export function isDataPurgeEnabled(): boolean {
  return (process.env[ENV_KEY] ?? '').trim().toLowerCase() !== DISABLED_VALUE;
}

export function retentionCutoff(now: Date): Date {
  return new Date(now.getTime() - DATA_RETENTION_DAYS * MS_PER_DAY);
}

type PurgeFn = (cutoff: Date, batch: number) => Promise<PurgeCounts>;

interface PurgeArgs {
  now?: Date;
  purge?: PurgeFn;
  batch?: number;
  maxRounds?: number;
}

export async function purgeExpiredData({
  now = new Date(),
  purge = purgeExpiredWidgetData,
  batch = PURGE_BATCH_ROWS,
  maxRounds = PURGE_MAX_ROUNDS,
}: PurgeArgs = {}): Promise<PurgeCounts> {
  const cutoff = retentionCutoff(now);
  const total: PurgeCounts = { widget_events: 0, widget_block_history: 0 };
  for (let round = 0; round < maxRounds; round += 1) {
    const counts = await purge(cutoff, batch);
    total.widget_events += counts.widget_events;
    total.widget_block_history += counts.widget_block_history;
    if (counts.widget_events < batch && counts.widget_block_history < batch) break;
  }
  return total;
}

interface ScheduleArgs {
  run?: () => Promise<PurgeCounts>;
  enabled?: () => boolean;
  initialDelayMs?: number;
  intervalMs?: number;
}

export function startRetentionSchedule({
  run = purgeExpiredData,
  enabled = isDataPurgeEnabled,
  initialDelayMs = PURGE_INITIAL_DELAY_MS,
  intervalMs = PURGE_INTERVAL_MS,
}: ScheduleArgs = {}): () => void {
  let running = false;

  const tick = async () => {
    if (running || !enabled()) return;
    running = true;
    try {
      const counts = await run();
      if (counts.widget_events > 0 || counts.widget_block_history > 0) {
        logger.info('retention purge done', { ...counts, retention_days: DATA_RETENTION_DAYS });
      }
    } catch (err) {
      logger.warn('retention purge failed', { err });
    } finally {
      running = false;
    }
  };

  const first = setTimeout(() => void tick(), initialDelayMs);
  const repeat = setInterval(() => void tick(), intervalMs);
  first.unref();
  repeat.unref();
  return () => {
    clearTimeout(first);
    clearInterval(repeat);
  };
}
