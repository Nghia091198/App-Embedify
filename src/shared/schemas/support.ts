import { z } from 'zod';
import { SUPPORT_MESSAGE_MAX_LENGTH } from '../constants/support.js';

export const sendSupportMessageBodySchema = z.object({
  body: z.string().trim().min(1).max(SUPPORT_MESSAGE_MAX_LENGTH),
});

export const supportMessagesQuerySchema = z.object({
  after: z.coerce.number().int().min(0).optional().catch(undefined),
});
