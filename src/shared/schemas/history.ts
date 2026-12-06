import { z } from 'zod';
import { ContentType } from '../constants/contentType.js';
import {
  DEFAULT_HISTORY_RANGE,
  HISTORY_CURSOR_MAX_LENGTH,
  HISTORY_MAX_PAGE_SIZE,
  HISTORY_PAGE_SIZE,
  HISTORY_USER_KEY_MAX_LENGTH,
  HISTORY_USER_KEY_PATTERN,
  HistoryRange,
} from '../constants/history.js';
import { decodeHistoryCursor } from '../lib/historyCursor.js';

export const adminHistoryQuerySchema = z.object({
  type: z.enum(ContentType).optional().catch(undefined),
  user: z
    .string()
    .max(HISTORY_USER_KEY_MAX_LENGTH)
    .regex(HISTORY_USER_KEY_PATTERN)
    .optional()
    .catch(undefined),
  range: z.enum(HistoryRange).optional().catch(undefined).transform((value) => value ?? DEFAULT_HISTORY_RANGE),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(HISTORY_MAX_PAGE_SIZE)
    .optional()
    .transform((value) => value ?? HISTORY_PAGE_SIZE)
    .catch(HISTORY_PAGE_SIZE),
  cursor: z
    .string()
    .max(HISTORY_CURSOR_MAX_LENGTH)
    .optional()
    .transform((value, ctx) => {
      if (value === undefined || value === '') return undefined;
      const decoded = decodeHistoryCursor(value);
      if (!decoded) {
        ctx.addIssue({ code: 'custom', message: 'invalid cursor' });
        return z.NEVER;
      }
      return decoded;
    }),
});

export type AdminHistoryQuery = z.output<typeof adminHistoryQuerySchema>;
