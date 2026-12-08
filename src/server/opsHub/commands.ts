import { OpsCommandType, OpsEventType } from '../../shared/constants/opsHub.js';
import type { OpsCommand } from '../../shared/schemas/opsHub.js';
import type { OpsCommandResult } from '../../shared/types/opsHub.js';
import { getFeedback } from '../db/feedback.js';
import { updateShopBilling, type ShopBillingPatch } from '../db/shopInstalls.js';
import { getSupportChatConfig } from '../support/config.js';
import { changeFeedbackStatus } from '../support/feedback.js';
import { sendSupportReplyFromOps } from '../support/supportChat.js';
import { emitShopEvent } from './events.js';

export const OpsCommandError = {
  ShopNotFound: 'shop_not_found',
  FeedbackNotFound: 'feedback_not_found',
} as const;

export type OpsCommandError = (typeof OpsCommandError)[keyof typeof OpsCommandError];

const OK: OpsCommandResult = { ok: true };

async function patchBilling(orgId: string, patch: ShopBillingPatch, event: OpsEventType, now: Date): Promise<OpsCommandResult> {
  const found = await updateShopBilling(orgId, patch, now);
  if (!found) return { ok: false, error: OpsCommandError.ShopNotFound };
  await emitShopEvent(event, orgId, now);
  return OK;
}

export async function executeOpsCommand(command: OpsCommand, now: Date = new Date()): Promise<OpsCommandResult> {
  const orgId = command.org_id;
  switch (command.type) {
    case OpsCommandType.ShopLock:
      return patchBilling(orgId, { locked_at: now.toISOString(), lock_reason: command.data.reason ?? null }, OpsEventType.ShopLocked, now);
    case OpsCommandType.ShopUnlock:
      return patchBilling(orgId, { locked_at: null, lock_reason: null }, OpsEventType.ShopUnlocked, now);
    case OpsCommandType.TrialExtend:
      return patchBilling(orgId, { trial_ends_override: new Date(command.data.trial_ends_at).toISOString() }, OpsEventType.BillingChanged, now);
    case OpsCommandType.ShopComp:
      return patchBilling(orgId, { comped: true, comped_note: command.data.note ?? null }, OpsEventType.BillingChanged, now);
    case OpsCommandType.ShopUncomp:
      return patchBilling(orgId, { comped: false, comped_note: null }, OpsEventType.BillingChanged, now);
    case OpsCommandType.FeedbackReply: {
      const feedback = await getFeedback(orgId, command.data.feedback_id);
      if (!feedback) return { ok: false, error: OpsCommandError.FeedbackNotFound };
      await sendSupportReplyFromOps(orgId, command.data.body, getSupportChatConfig());
      return OK;
    }
    case OpsCommandType.FeedbackSetStatus: {
      const feedback = await getFeedback(orgId, command.data.feedback_id);
      if (!feedback) return { ok: false, error: OpsCommandError.FeedbackNotFound };
      await changeFeedbackStatus(feedback, command.data.status, feedback.title, now);
      return OK;
    }
    default: {
      const unhandled: never = command;
      return unhandled;
    }
  }
}
