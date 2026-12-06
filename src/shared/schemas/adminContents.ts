import { z } from 'zod';
import { CONTENT_LIST_MAX_PAGE, CONTENT_SEARCH_MAX_LENGTH, parseContentListPageSize } from '../constants/contentList.js';
import { ContentBlockStatus } from '../constants/contentStatus.js';
import { ContentType } from '../constants/contentType.js';

export const adminContentsParamSchema = z.object({
  type: z.enum(ContentType),
});

export const adminContentsQuerySchema = z.object({
  q: z
    .string()
    .optional()
    .transform((value) => (value ?? '').trim().slice(0, CONTENT_SEARCH_MAX_LENGTH))
    .catch(''),
  status: z.enum(ContentBlockStatus).optional(),
  page_size: z
    .unknown()
    .optional()
    .transform((value) => parseContentListPageSize(value)),
  page: z.coerce
    .number()
    .int()
    .min(1)
    .max(CONTENT_LIST_MAX_PAGE)
    .optional()
    .transform((value) => value ?? 1)
    .catch(1),
});

export type AdminContentsParam = z.output<typeof adminContentsParamSchema>;
export type AdminContentsQuery = z.output<typeof adminContentsQuerySchema>;
