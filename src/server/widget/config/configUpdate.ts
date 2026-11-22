import { z } from 'zod';
import { ThemeRenderMode } from '../../../shared/constants/themeContract.js';
import { clampProductThumbCount } from '../../db/widgetConfig.js';
import { sanitizeThemeColorCss } from './themeColor.js';

/**
 * Body POST /api/admin/config → các cặp [key, giá trị chuỗi] để lưu.
 * Mỗi key xét ĐỘC LẬP: sai kiểu → bỏ qua key đó (không loại cả request); key lạ bị loại.
 * Thêm thiết lập mới = thêm 1 trường vào configUpdateSchema.
 */

const DEFAULT_PRIMARY_COLOR = '#1d9e75';

const flag = z.boolean().optional().catch(undefined);
/** Lưu nguyên văn (CSS, URL, nhãn — khoảng trắng có thể có nghĩa). */
const rawText = z.string().optional().catch(undefined);
/** Màu theme đi thẳng vào CSS của iframe → phải làm sạch. */
const themeColor = z.string().transform(sanitizeThemeColorCss).optional().catch(undefined);

export const configUpdateSchema = z.object({
  enable_add_to_cart: flag,
  enable_quick_view: flag,
  show_price: flag,
  show_variants: flag,
  show_quantity: flag,
  show_product_thumbs: flag,
  enable_contact: flag,

  contact_label: rawText,
  contact_url: rawText,
  custom_css: rawText,
  font_import_url: rawText,
  font_family: rawText,
  theme_cart_count_selector: z.string().trim().optional().catch(undefined),

  theme_page_bg: themeColor,
  theme_page_text: themeColor,
  theme_title_text: themeColor,
  theme_border_color: themeColor,
  theme_button_color: themeColor,
  theme_link_hover_color: themeColor,

  primary_color: z
    .string()
    .transform((v) => v.trim() || DEFAULT_PRIMARY_COLOR)
    .optional()
    .catch(undefined),
  product_thumb_count: z
    .union([z.number(), z.string()])
    .transform((v) => clampProductThumbCount(v))
    .optional()
    .catch(undefined),
  theme_render_mode: z.enum([ThemeRenderMode.Embedify, ThemeRenderMode.Theme]).optional().catch(undefined),
});

export type ConfigUpdate = z.output<typeof configUpdateSchema>;

/** Body không phải object (null, chuỗi…) → không có gì để lưu. */
export function buildConfigUpdate(body: unknown): Array<[string, string]> {
  const parsed = configUpdateSchema.safeParse(body && typeof body === 'object' ? body : {});
  if (!parsed.success) return [];
  return Object.entries(parsed.data)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => [key, String(value)]);
}
