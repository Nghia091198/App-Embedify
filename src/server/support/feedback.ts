import {
  FEEDBACK_PREVIEW_MAX_LENGTH,
  FEEDBACK_SNAPSHOT_DAYS,
  FEEDBACK_TITLE_MAX_LENGTH,
  FeedbackStatus,
  OpsEventType,
} from '../../shared/constants/opsHub.js';
import { MS_PER_DAY } from '../../shared/constants/plans.js';
import type { OpsFeedbackState } from '../../shared/types/opsHub.js';
import type { SupportFeedbackView, SupportMessage } from '../../shared/types/support.js';
import { createFeedback, findOpenFeedback, listFeedbackSince, updateFeedback, type FeedbackRow } from '../db/feedback.js';
import { logger } from '../lib/logger.js';
import { enqueueOpsEvent } from '../opsHub/events.js';

function clip(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

export function toFeedbackView(row: FeedbackRow): SupportFeedbackView {
  return { id: row.id, title: row.title, status: row.status };
}

export function toFeedbackState(row: FeedbackRow, lastMessage: string): OpsFeedbackState {
  return {
    feedback_id: row.id,
    org_id: row.org_id,
    title: row.title,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
    last_message_preview: clip(lastMessage, FEEDBACK_PREVIEW_MAX_LENGTH),
    unread_by_shop: row.shop_unread,
  };
}

async function emitStatusChanged(row: FeedbackRow, lastMessage: string, now: Date): Promise<void> {
  await enqueueOpsEvent(OpsEventType.FeedbackStatusChanged, row.org_id, { feedback: toFeedbackState(row, lastMessage) }, now);
}

async function emitMessage(row: FeedbackRow, message: SupportMessage, now: Date): Promise<void> {
  await enqueueOpsEvent(OpsEventType.FeedbackMessage, row.org_id, { feedback_id: row.id, message }, now);
}

export async function recordMerchantFeedback(orgId: string, message: SupportMessage, now: Date = new Date()): Promise<FeedbackRow | null> {
  try {
    const open = await findOpenFeedback(orgId);
    if (!open) {
      const created = await createFeedback(orgId, clip(message.body, FEEDBACK_TITLE_MAX_LENGTH), now);
      await enqueueOpsEvent(OpsEventType.FeedbackCreated, orgId, { feedback: toFeedbackState(created, message.body) }, now);
      await emitMessage(created, message, now);
      return created;
    }
    const reopened = open.status === FeedbackStatus.AwaitingShopConfirm;
    const updated = await updateFeedback(open.id, { shop_unread: false, ...(reopened ? { status: FeedbackStatus.WaitingReply } : {}) }, now);
    if (reopened) await emitStatusChanged(updated, message.body, now);
    await emitMessage(updated, message, now);
    return updated;
  } catch (err) {
    logger.warn('feedback: record merchant message failed', { org_id: orgId, err });
    return null;
  }
}

export async function recordSupportReply(orgId: string, message: SupportMessage, now: Date = new Date()): Promise<void> {
  try {
    const open = await findOpenFeedback(orgId);
    if (!open) return;
    const updated = await updateFeedback(open.id, { shop_unread: true }, now);
    await emitMessage(updated, message, now);
  } catch (err) {
    logger.warn('feedback: record support reply failed', { org_id: orgId, err });
  }
}

export async function changeFeedbackStatus(row: FeedbackRow, status: FeedbackStatus, lastMessage: string, now: Date = new Date()): Promise<FeedbackRow> {
  if (row.status === status) return row;
  const updated = await updateFeedback(row.id, { status }, now);
  await emitStatusChanged(updated, lastMessage, now);
  return updated;
}

export async function loadFeedbackStates(now: Date = new Date()): Promise<OpsFeedbackState[]> {
  const rows = await listFeedbackSince(new Date(now.getTime() - FEEDBACK_SNAPSHOT_DAYS * MS_PER_DAY));
  return rows.map((row) => toFeedbackState(row, row.title));
}
