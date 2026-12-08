import type { FeedbackStatus, OpsEventType, OpsShopStatus } from '../constants/opsHub.js';

export interface OpsShopState {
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
  status: OpsShopStatus;
  plan_code: string | null;
  price_vnd: number | null;
  trial_ends_at: string | null;
  paid_until: string | null;
  locked_at: string | null;
  lock_reason: string | null;
  comped: boolean;
  admin_url: string | null;
}

export interface OpsFeedbackState {
  feedback_id: string;
  org_id: string;
  title: string;
  status: FeedbackStatus;
  created_at: string;
  updated_at: string;
  last_message_preview: string;
  unread_by_shop: boolean;
}

export interface OpsEvent {
  event_id: string;
  type: OpsEventType;
  occurred_at: string;
  org_id: string | null;
  data: Record<string, unknown>;
}

export interface OpsEventsBody {
  schema_version: number;
  app_id: string;
  app_version: string;
  events: OpsEvent[];
}

export interface OpsAppInfo {
  name: string;
  price_vnd: number;
  billing_period: string;
  trial_days: number;
}

export interface OpsSnapshotBody {
  schema_version: number;
  app_id: string;
  app_version: string;
  generated_at: string;
  page: number;
  page_count: number;
  app: OpsAppInfo;
  shops: OpsShopState[];
  feedback: OpsFeedbackState[];
}

export interface OpsCommandResult {
  ok: boolean;
  duplicate?: boolean;
  error?: string;
}

