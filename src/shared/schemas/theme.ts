import { z } from 'zod';

/** Giới hạn trên của batchLimit — khớp giới hạn kết quả /search của Haravan mà theme đang dùng. */
export const THEME_BATCH_LIMIT_MAX = 50;

/**
 * Khai báo theme tự đặt trong layout (`<script type="application/json" id="embedify-theme">`).
 * Trường bắt buộc sai → cả khai báo không hợp lệ. Trường tuỳ chọn sai → dùng mặc định, không loại khai báo.
 */
export const themeDeclarationSchema = z.object({
  /** Họ theme, vd. `fox`. */
  family: z.string().trim().regex(/^[a-z0-9-]{1,40}$/),
  /** Phiên bản theme — đổi khi thẻ sản phẩm đổi giao diện. */
  version: z.string().trim().regex(/^[0-9A-Za-z.+-]{1,32}$/),
  /** Phiên bản hợp đồng với Embedify. */
  contract: z.coerce.number().int().min(1),
  /** Template phụ render thẻ sản phẩm hàng loạt: `/search?...&view=<cardView>`. */
  cardView: z.string().trim().regex(/^[a-z0-9_-]{1,40}$/),
  /** Số sản phẩm tối đa mỗi request. */
  batchLimit: z.coerce
    .number()
    .int()
    .positive()
    .catch(THEME_BATCH_LIMIT_MAX)
    .transform((n) => Math.min(n, THEME_BATCH_LIMIT_MAX)),
  /** Đường dẫn object giỏ hàng trên `window` (vd. `FOX.cartAction`) — chỉ thuộc tính thuần, chặn chèn code. */
  cartApi: z
    .string()
    .trim()
    .regex(/^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*){0,3}$/)
    .nullable()
    .catch(null),
});
