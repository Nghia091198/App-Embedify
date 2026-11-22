import type { z } from 'zod';
import type { themeDeclarationSchema } from '../schemas/theme.js';

/** Khai báo theme đã kiểm tra — suy ra từ themeDeclarationSchema (shared/schemas/theme.ts). */
export type ThemeDeclaration = z.infer<typeof themeDeclarationSchema>;

/** GET /api/admin/theme-status */
export interface ThemeStatusResponse {
  /** Khai báo đọc được từ trang chủ storefront; null = theme không thuộc hệ sinh thái. */
  declaration: ThemeDeclaration | null;
  /** Hợp đồng theme khai báo có được app hỗ trợ không. */
  supported: boolean;
  /** Không đọc được storefront (mạng, shop khoá mật khẩu…). */
  error?: string;
}
