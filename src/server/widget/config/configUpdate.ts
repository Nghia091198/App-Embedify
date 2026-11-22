import { clampProductThumbCount } from '../../db/widgetConfig.js';
import { ThemeRenderMode } from '../../../shared/constants/themeContract.js';
import { sanitizeThemeColorCss } from './themeColor.js';

/**
 * Đọc body POST /api/admin/config → các cặp [key, giá trị chuỗi] để lưu.
 * Chỉ nhận key đã khai báo dưới đây, đúng kiểu; key lạ / sai kiểu bị bỏ qua. Hàm thuần.
 * Thêm thiết lập mới = thêm key vào đúng nhóm.
 */

const BOOLEAN_KEYS = [
  'enable_add_to_cart',
  'enable_quick_view',
  'show_price',
  'show_variants',
  'show_quantity',
  'show_product_thumbs',
  'enable_contact',
] as const;

/** Lưu nguyên văn (CSS, URL, nhãn — khoảng trắng có thể có nghĩa). */
const RAW_STRING_KEYS = ['contact_label', 'contact_url', 'custom_css', 'font_import_url', 'font_family'] as const;

const TRIMMED_STRING_KEYS = ['theme_cart_count_selector'] as const;

/** Màu theme đi thẳng vào CSS của iframe → phải làm sạch. */
const THEME_COLOR_KEYS = [
  'theme_page_bg',
  'theme_page_text',
  'theme_title_text',
  'theme_border_color',
  'theme_button_color',
  'theme_link_hover_color',
] as const;

const DEFAULT_PRIMARY_COLOR = '#1d9e75';

export function buildConfigUpdate(body: Record<string, unknown>): Array<[string, string]> {
  const entries: Array<[string, string]> = [];

  for (const key of BOOLEAN_KEYS) {
    const v = body[key];
    if (typeof v === 'boolean') entries.push([key, v ? 'true' : 'false']);
  }
  for (const key of RAW_STRING_KEYS) {
    const v = body[key];
    if (typeof v === 'string') entries.push([key, v]);
  }
  for (const key of TRIMMED_STRING_KEYS) {
    const v = body[key];
    if (typeof v === 'string') entries.push([key, v.trim()]);
  }
  for (const key of THEME_COLOR_KEYS) {
    const v = body[key];
    if (typeof v === 'string') entries.push([key, sanitizeThemeColorCss(v)]);
  }

  if (typeof body.primary_color === 'string') {
    entries.push(['primary_color', body.primary_color.trim() || DEFAULT_PRIMARY_COLOR]);
  }
  const thumbCount = body.product_thumb_count;
  if (typeof thumbCount === 'number' || typeof thumbCount === 'string') {
    entries.push(['product_thumb_count', String(clampProductThumbCount(thumbCount))]);
  }
  if (body.theme_render_mode === ThemeRenderMode.Embedify || body.theme_render_mode === ThemeRenderMode.Theme) {
    entries.push(['theme_render_mode', body.theme_render_mode]);
  }

  return entries;
}
