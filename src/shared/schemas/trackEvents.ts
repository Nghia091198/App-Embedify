import { z } from 'zod';
import { ContentType } from '../constants/contentType.js';
import {
  TRACK_BATCH_MAX_EVENTS,
  TrackEventType,
  TrackMethod,
  TrackRenderMode,
  TrackSource,
} from '../constants/tracking.js';

const MAX_CONTENT_ID_LENGTH = 64;
const MAX_THEME_FAMILY_LENGTH = 40;
const MAX_BLOCK_INDEX = 999;
const MAX_QUANTITY = 999;

const numericId = z.string().regex(/^\d{1,20}$/);
const randomId = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/);

export const trackEventSchema = z.object({
  event_id: z.string().regex(/^[A-Za-z0-9_:-]{8,64}$/),
  type: z.enum([TrackEventType.ProductClick, TrackEventType.AtcDirect, TrackEventType.AtcAssisted]),
  org_id: numericId,
  content_type: z.enum([ContentType.Article, ContentType.Page, ContentType.Product]),
  content_id: z.string().min(1).max(MAX_CONTENT_ID_LENGTH),
  block_index: z.number().int().min(0).max(MAX_BLOCK_INDEX),
  product_id: numericId,
  variant_id: numericId.optional(),
  quantity: z.number().int().min(1).max(MAX_QUANTITY).optional(),
  visitor_id: randomId,
  render_mode: z.enum([TrackRenderMode.Iframe, TrackRenderMode.Theme]),
  theme_family: z.string().max(MAX_THEME_FAMILY_LENGTH).optional(),
  source: z.enum([TrackSource.Block, TrackSource.Quickview]),
  method: z.enum([TrackMethod.Direct, TrackMethod.CartDiff, TrackMethod.FormSubmit, TrackMethod.CartEvent]),
  occurred_at: z.number().int().positive(),
});

export const trackEventsBatchSchema = z.object({
  events: z.array(trackEventSchema).min(1).max(TRACK_BATCH_MAX_EVENTS),
});

export type TrackEvent = z.output<typeof trackEventSchema>;
export type TrackEventsBatch = z.output<typeof trackEventsBatchSchema>;
