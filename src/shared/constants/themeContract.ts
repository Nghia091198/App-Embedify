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

const FAMILY_RE = /^[a-z0-9-]{1,40}$/;
const VERSION_RE = /^[0-9A-Za-z.+-]{1,32}$/;
const VIEW_RE = /^[a-z0-9_-]{1,40}$/;
const GLOBAL_PATH_RE = /^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*){0,3}$/;

/** Khai báo hợp lệ hoặc null. Không throw — dữ liệu đến từ theme của shop. */
export function parseThemeDeclaration(raw: unknown): ThemeDeclaration | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const family = typeof r.family === 'string' ? r.family.trim() : '';
  const version = typeof r.version === 'string' ? r.version.trim() : '';
  const cardView = typeof r.cardView === 'string' ? r.cardView.trim() : '';
  const contract = Number(r.contract);
  if (!FAMILY_RE.test(family) || !VERSION_RE.test(version) || !VIEW_RE.test(cardView)) return null;
  if (!Number.isInteger(contract) || contract < 1) return null;
  const limit = Number(r.batchLimit);
  const batchLimit = Number.isInteger(limit) && limit > 0 ? Math.min(limit, THEME_BATCH_LIMIT_MAX) : THEME_BATCH_LIMIT_MAX;
  const cartApi = typeof r.cartApi === 'string' && GLOBAL_PATH_RE.test(r.cartApi.trim()) ? r.cartApi.trim() : null;
  return { family, version, contract, cardView, batchLimit, cartApi };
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
