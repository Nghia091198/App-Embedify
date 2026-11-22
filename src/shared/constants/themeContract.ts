import type { ThemeDeclaration } from '../types/theme.js';

/**
 * HỢP ĐỒNG THEME giữa Embedify và theme thuộc hệ sinh thái (đầu tiên: FOX Fashion).
 * Theme khai báo trong layout, snippet đọc trên storefront, server đọc để mở tuỳ chọn trong admin.
 * public/widget-snippet.js lặp lại các giá trị này bằng JS thuần — test themeContract.test.ts đối chiếu.
 *
 * File này KHÔNG import zod (client dùng ThemeRenderMode) — đọc / kiểm tra khai báo: shared/schemas/theme.ts.
 */

export const THEME_DECLARATION_ELEMENT_ID = 'embedify-theme';
/** Bọc mỗi thẻ sản phẩm trong template `cardView` của theme. */
export const THEME_CARD_PRODUCT_ATTR = 'data-emb-product-id';
export const SUPPORTED_THEME_CONTRACTS: readonly number[] = [1];
/** Giới hạn trên của batchLimit — khớp giới hạn kết quả /search của Haravan mà theme đang dùng. */
export const THEME_BATCH_LIMIT_MAX = 50;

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

export function isSupportedThemeContract(declaration: ThemeDeclaration | null): boolean {
  return declaration != null && SUPPORTED_THEME_CONTRACTS.includes(declaration.contract);
}
