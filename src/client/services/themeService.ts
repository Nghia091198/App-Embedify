import { api } from '@/client/lib/apiClient';
import { ApiRoute } from '@/shared/constants/apiRoutes';
import type { ThemeStatusResponse } from '@/shared/types/theme';

/** Theme của shop có thuộc hệ sinh thái Embedify không (server đọc khai báo từ trang chủ storefront). */
export function getThemeStatus(signal?: AbortSignal) {
  return api.get<ThemeStatusResponse>(ApiRoute.AdminThemeStatus, { signal, cache: 'no-store' });
}
