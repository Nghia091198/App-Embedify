import { z } from 'zod';
import { ContentType } from '../constants/contentType.js';

/**
 * Body PUT /api/admin/contents/:type/:id/blocks. Giá trị sai kiểu trong TỪNG block → dùng mặc định (không loại cả request);
 * thiếu content_type / content_id / blocks → request không hợp lệ.
 */

const GRID_DESKTOP_COLS = [2, 3, 4, 5] as const;
const GRID_MOBILE_COLS = [1, 2] as const;
const DEFAULT_GRID_DESKTOP_COLS = 4;
const DEFAULT_GRID_MOBILE_COLS = 2;
const GAP_PX = { min: 8, max: 48, fallback: 12 } as const;
const DEFAULT_SLIDER_DESKTOP_COUNT = 4;
const DEFAULT_SLIDER_MOBILE_COUNT = 1.5;
const DEFAULT_POSITION = 'end';

/** Số; thiếu (null/undefined) hoặc không phải số → `fallback`. */
const numberOr = (fallback: number) =>
  z.preprocess((v) => (v == null ? fallback : Number(v)), z.number()).catch(fallback);

/** Chỉ nhận giá trị trong `allowed`, ngoài danh sách → `fallback`. */
const oneOf = <T extends number>(allowed: readonly T[], fallback: T) =>
  numberOr(fallback).transform((n): T => ((allowed as readonly number[]).includes(n) ? (n as T) : fallback));

const blockSchema = z.object({
  block_index: z.unknown().optional(),
  title: z
    .unknown()
    .optional()
    .transform((raw) => {
      const trimmed = raw == null ? '' : String(raw).trim();
      return trimmed.length > 0 ? trimmed : null;
    }),
  position: z.string().catch(DEFAULT_POSITION),
  display_type: z
    .unknown()
    .optional()
    .transform((v): 'grid' | 'slider' => (v === 'slider' ? 'slider' : 'grid')),
  grid_desktop_cols: oneOf(GRID_DESKTOP_COLS, DEFAULT_GRID_DESKTOP_COLS),
  grid_mobile_cols: oneOf(GRID_MOBILE_COLS, DEFAULT_GRID_MOBILE_COLS),
  grid_gap_px: numberOr(GAP_PX.fallback).transform((n) => Math.min(GAP_PX.max, Math.max(GAP_PX.min, Math.round(n)))),
  slider_desktop_count: numberOr(DEFAULT_SLIDER_DESKTOP_COUNT),
  slider_mobile_count: numberOr(DEFAULT_SLIDER_MOBILE_COUNT),
  product_ids: z.array(z.unknown()).catch([]).transform((ids) => ids.map(String)),
});

/** Phần tử không phải object → coi như {} (mọi trường lấy mặc định), giữ hành vi cũ. */
export const blocksInputSchema = z
  .array(z.preprocess((v) => (v && typeof v === 'object' ? v : {}), blockSchema))
  .transform((blocks) =>
    blocks.map(({ block_index, ...rest }, index) => ({ ...rest, block_index: Number(block_index ?? index) })),
  );

const optionalTrimmedString = z
  .unknown()
  .optional()
  .transform((v) => (v == null ? '' : String(v).trim()) || undefined);

export const saveBlocksRequestSchema = z.object({
  content_type: z.enum([ContentType.Article, ContentType.Page, ContentType.Product]),
  content_id: z.coerce.string().trim().min(1),
  blog_id: optionalTrimmedString,
  content_title: z
    .unknown()
    .optional()
    .transform((v) => (v == null ? '' : String(v).trim())),
  content_thumbnail: z
    .unknown()
    .optional()
    .transform((v) => (v == null ? '' : String(v))),
  /** false → chỉ lưu DB, không ghi body_html trên Haravan. */
  touch_haravan: z.boolean().optional().catch(undefined),
  blocks: z.array(z.unknown()),
});

export const saveBlocksBodySchema = saveBlocksRequestSchema.omit({ content_type: true, content_id: true, blog_id: true });

export const contentBlocksParamSchema = z.object({
  type: z.enum(ContentType),
  id: z.string().trim().min(1),
});

export const contentBlocksQuerySchema = z.object({ blog_id: optionalTrimmedString });

export type BlockInput = z.output<typeof blocksInputSchema>[number];
export type SaveBlocksRequestBody = z.output<typeof saveBlocksRequestSchema>;
export type SaveBlocksBody = z.output<typeof saveBlocksBodySchema>;
