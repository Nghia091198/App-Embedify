import { z } from 'zod';
import { ContentType } from '../constants/contentType.js';

/**
 * Endpoint PUBLIC — iframe widget-frame.html / widget-snippet.js trên các shop đang chạy gọi tới.
 * Tên tham số là hợp đồng: chỉ thêm, không đổi.
 */

const optionalTrimmed = z
  .string()
  .optional()
  .transform((v) => v?.trim() || undefined);

/** GET /api/widget/blocks */
export const publicBlocksQuerySchema = z
  .object({
    content_type: z.enum([ContentType.Article, ContentType.Page, ContentType.Product]),
    content_id: z.string().trim().min(1),
    org_id: z.string().trim().min(1),
    blog_id: optionalTrimmed,
    /** Tên cũ của blog_id (widget-frame.html gửi `bid`). */
    bid: optionalTrimmed,
    /** Chỉ lấy 1 block — sai định dạng thì bỏ qua (lấy tất cả). */
    bi: z
      .string()
      .regex(/^\d+$/)
      .optional()
      .catch(undefined),
  })
  .transform(({ blog_id, bid, bi, ...rest }) => ({
    ...rest,
    blogId: blog_id ?? bid,
    blockIndex: bi == null ? null : parseInt(bi, 10),
  }));

export type PublicBlocksQuery = z.output<typeof publicBlocksQuerySchema>;

/** POST /api/storefront/cart-add — body */
export const cartAddBodySchema = z.object({
  variantId: z.union([z.string(), z.number()]).transform(String).pipe(z.string().trim().min(1)),
  quantity: z
    .unknown()
    .optional()
    .transform((v) => Math.max(1, Number(v) || 1)),
});

/** POST /api/storefront/cart-add — query (fallback tìm shop khi iframe không có cookie session) */
export const cartAddQuerySchema = z.object({ org_id: optionalTrimmed });
