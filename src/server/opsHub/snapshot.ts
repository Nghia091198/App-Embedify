import { OPS_BILLING_PERIOD, OPS_SCHEMA_VERSION, OPS_SNAPSHOT_PAGE_SIZE } from '../../shared/constants/opsHub.js';
import { PLAN_PRICE_VND, TRIAL_DAYS } from '../../shared/constants/plans.js';
import { WIDGET_DEFAULTS } from '../../shared/constants/widgetDefaults.js';
import type { OpsFeedbackState, OpsShopState, OpsSnapshotBody } from '../../shared/types/opsHub.js';
import { entitlementsFromRecords } from '../billing/entitlements.js';
import { listShopInstalls } from '../db/shopInstalls.js';
import { listShopSubscriptions } from '../db/shopSubscriptions.js';
import { listTrialStarts } from '../db/shopTrials.js';
import type { OpsHubConfig } from './config.js';
import { buildShopState } from './shopState.js';

export type FeedbackLoader = () => Promise<OpsFeedbackState[]>;

export async function loadAllShopStates(config: OpsHubConfig, now: Date): Promise<OpsShopState[]> {
  const [installs, subscriptions, trials] = await Promise.all([listShopInstalls(), listShopSubscriptions(), listTrialStarts()]);
  return installs.map((install) =>
    buildShopState({
      install,
      entitlements: entitlementsFromRecords({
        orgId: install.org_id,
        install,
        subscription: subscriptions.get(install.org_id) ?? null,
        trialStartedAt: trials.get(install.org_id) ?? null,
        now,
      }),
      adminAppPath: config.adminAppPath,
    }),
  );
}

export function paginateSnapshot(
  config: OpsHubConfig,
  shops: OpsShopState[],
  feedback: OpsFeedbackState[],
  now: Date,
): OpsSnapshotBody[] {
  const pageCount = Math.max(1, Math.ceil(shops.length / OPS_SNAPSHOT_PAGE_SIZE));
  return Array.from({ length: pageCount }, (_, index) => ({
    schema_version: OPS_SCHEMA_VERSION,
    app_id: config.appId,
    app_version: config.appVersion,
    generated_at: now.toISOString(),
    page: index + 1,
    page_count: pageCount,
    app: { name: WIDGET_DEFAULTS.APP_NAME, price_vnd: PLAN_PRICE_VND, billing_period: OPS_BILLING_PERIOD, trial_days: TRIAL_DAYS },
    shops: shops.slice(index * OPS_SNAPSHOT_PAGE_SIZE, (index + 1) * OPS_SNAPSHOT_PAGE_SIZE),
    feedback: index === 0 ? feedback : [],
  }));
}
