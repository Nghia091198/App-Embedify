export const OPS_SCHEMA_VERSION = 1;

export const OpsShopStatus = {
  Uninstalled: 'uninstalled',
  Locked: 'locked',
  Comped: 'comped',
  Paid: 'paid',
  Trial: 'trial',
  Expired: 'expired',
} as const;

export type OpsShopStatus = (typeof OpsShopStatus)[keyof typeof OpsShopStatus];

export const OpsEventType = {
  ShopInstalled: 'shop.installed',
  ShopUninstalled: 'shop.uninstalled',
  ShopUpdated: 'shop.updated',
  ShopActivity: 'shop.activity',
  BillingChanged: 'billing.changed',
  ShopLocked: 'shop.locked',
  ShopUnlocked: 'shop.unlocked',
  FeedbackCreated: 'feedback.created',
  FeedbackMessage: 'feedback.message',
  FeedbackStatusChanged: 'feedback.status_changed',
  AppHeartbeat: 'app.heartbeat',
} as const;

export type OpsEventType = (typeof OpsEventType)[keyof typeof OpsEventType];

export const OpsCommandType = {
  ShopLock: 'shop.lock',
  ShopUnlock: 'shop.unlock',
  TrialExtend: 'trial.extend',
  ShopComp: 'shop.comp',
  ShopUncomp: 'shop.uncomp',
  FeedbackReply: 'feedback.reply',
  FeedbackSetStatus: 'feedback.set_status',
} as const;

export type OpsCommandType = (typeof OpsCommandType)[keyof typeof OpsCommandType];

export const FeedbackStatus = {
  WaitingReply: 'waiting_reply',
  InProgress: 'in_progress',
  AwaitingShopConfirm: 'awaiting_shop_confirm',
  Confirmed: 'confirmed',
} as const;

export type FeedbackStatus = (typeof FeedbackStatus)[keyof typeof FeedbackStatus];

export const ShopInstallChange = {
  Installed: 'installed',
  Reinstalled: 'reinstalled',
  ProfileChanged: 'profile_changed',
  Unchanged: 'unchanged',
} as const;

export type ShopInstallChange = (typeof ShopInstallChange)[keyof typeof ShopInstallChange];

export const FEEDBACK_TITLE_MAX_LENGTH = 80;
export const FEEDBACK_PREVIEW_MAX_LENGTH = 160;
export const FEEDBACK_SNAPSHOT_DAYS = 90;

export const OpsHeader = {
  App: 'x-ops-app',
  Timestamp: 'x-ops-timestamp',
  Signature: 'x-ops-signature',
} as const;

export const OPS_SIGNATURE_PREFIX = 'sha256=';
export const OPS_SIGNATURE_MAX_SKEW_SEC = 300;
export const OPS_EVENT_BATCH_SIZE = 100;
export const OPS_SNAPSHOT_PAGE_SIZE = 500;
export const OPS_FLUSH_INTERVAL_MS = 30_000;
export const OPS_HEARTBEAT_INTERVAL_MS = 15 * 60_000;
export const OPS_SNAPSHOT_INTERVAL_MS = 24 * 60 * 60_000;
export const OPS_SNAPSHOT_INITIAL_DELAY_MS = 2 * 60_000;
export const OPS_RETRY_BASE_MS = 60_000;
export const OPS_RETRY_MAX_MS = 6 * 60 * 60_000;
export const OPS_OUTBOX_GIVE_UP_MS = 48 * 60 * 60_000;
export const OPS_OUTBOX_KEEP_MS = 30 * 24 * 60 * 60_000;
export const OPS_REQUEST_TIMEOUT_MS = 15_000;
export const SHOP_ACTIVITY_WRITE_INTERVAL_MS = 5 * 60_000;
export const SHOP_ACTIVITY_EVENT_INTERVAL_MS = 60 * 60_000;
export const OPS_LOCK_REASON_MAX_LENGTH = 500;
export const OPS_BILLING_PERIOD = 'month';
