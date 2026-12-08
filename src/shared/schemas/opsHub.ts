import { z } from 'zod';
import { FeedbackStatus, OPS_LOCK_REASON_MAX_LENGTH, OPS_SCHEMA_VERSION, OpsCommandType } from '../constants/opsHub.js';
import { SUPPORT_MESSAGE_MAX_LENGTH } from '../constants/support.js';

const commandBase = {
  schema_version: z.literal(OPS_SCHEMA_VERSION),
  command_id: z.string().trim().min(1).max(100),
  org_id: z.string().trim().min(1).max(40),
};

const isoDate = z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'invalid_date');

export const opsCommandSchema = z.discriminatedUnion('type', [
  z.object({
    ...commandBase,
    type: z.literal(OpsCommandType.ShopLock),
    data: z.object({ reason: z.string().trim().max(OPS_LOCK_REASON_MAX_LENGTH).optional() }).default({}),
  }),
  z.object({ ...commandBase, type: z.literal(OpsCommandType.ShopUnlock), data: z.object({}).passthrough().default({}) }),
  z.object({ ...commandBase, type: z.literal(OpsCommandType.TrialExtend), data: z.object({ trial_ends_at: isoDate }) }),
  z.object({
    ...commandBase,
    type: z.literal(OpsCommandType.ShopComp),
    data: z.object({ note: z.string().trim().max(OPS_LOCK_REASON_MAX_LENGTH).optional() }).default({}),
  }),
  z.object({ ...commandBase, type: z.literal(OpsCommandType.ShopUncomp), data: z.object({}).passthrough().default({}) }),
  z.object({
    ...commandBase,
    type: z.literal(OpsCommandType.FeedbackReply),
    data: z.object({ feedback_id: z.string().trim().min(1), body: z.string().trim().min(1).max(SUPPORT_MESSAGE_MAX_LENGTH) }),
  }),
  z.object({
    ...commandBase,
    type: z.literal(OpsCommandType.FeedbackSetStatus),
    data: z.object({ feedback_id: z.string().trim().min(1), status: z.enum(Object.values(FeedbackStatus) as [FeedbackStatus, ...FeedbackStatus[]]) }),
  }),
]);

export type OpsCommand = z.infer<typeof opsCommandSchema>;
