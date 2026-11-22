import { THEME_BATCH_LIMIT_MAX, themeDeclarationSchema } from '../schemas/theme.js';
import type { ThemeDeclaration } from '../types/theme.js';

/**
 * HỢP ĐỒNG THEME giữa Embedify và theme thuộc hệ sinh thái (đầu tiên: FOX Fashion).
 * Theme khai báo trong layout, snippet đọc trên storefront, server đọc để mở tuỳ chọn trong admin.
 * public/widget-snippet.js lặp lại các giá trị này bằng JS thuần — test themeContract.test.ts đối chiếu.
 */

export const THEME_DECLARATION_ELEMENT_ID = 'embedify-theme';
/** Bọc mỗi thẻ sản phẩm trong template `cardView` của theme. */
export const THEME_CARD_PRODUCT_ATTR = 'data-emb-product-id';
export const SUPPORTED_THEME_CONTRACTS: readonly number[] = [1];
export { THEME_BATCH_LIMIT_MAX };

export const ThemeRenderMode = {
  /** Mặc định: block trong iframe widget-frame.html, giao diện Embedify. */
  Embedify: 'embedify',
  /** Theme thuộc hệ sinh thái: chèn thẻ sản phẩm do chính theme render. */
  Theme: 'theme',
} as const;

export type ThemeRenderMode = (typeof ThemeRenderMode)[keyof typeof ThemeRenderMode];

export function parseThemeRenderMode(value: unknown): ThemeRenderMode {
  return value === ThemeRenderMode.Theme ? ThemeRenderMode.Theme : ThemeRenderMode.Embedify;
}

/** Khai báo hợp lệ hoặc null. Không throw — dữ liệu đến từ theme của shop. */
export function parseThemeDeclaration(raw: unknown): ThemeDeclaration | null {
  const parsed = themeDeclarationSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function isSupportedThemeContract(declaration: ThemeDeclaration | null): boolean {
  return declaration != null && SUPPORTED_THEME_CONTRACTS.includes(declaration.contract);
}

const DECLARATION_SCRIPT_RE = new RegExp(
  `<script\\b[^>]*\\bid=["']${THEME_DECLARATION_ELEMENT_ID}["'][^>]*>([\\s\\S]*?)<\\/script>`,
  'i',
);

/** Đọc khai báo từ HTML trang storefront (server dùng khi admin mở Thiết lập). */
export function extractThemeDeclarationFromHtml(html: string): ThemeDeclaration | null {
  const match = DECLARATION_SCRIPT_RE.exec(html ?? '');
  if (!match) return null;
  try {
    return parseThemeDeclaration(JSON.parse(match[1].trim()));
  } catch {
    return null;
  }
}
