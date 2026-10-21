import { api } from '@/client/lib/apiClient';
import type { WidgetConfigParsed } from '@/shared/types/widget';

/** Cấu hình widget của shop (trang Thiết lập). */

/** Lưu toàn bộ bản nháp. `show_variants` luôn tắt — chọn biến thể chưa hỗ trợ trên storefront. */
export function saveConfig(draft: WidgetConfigParsed) {
  return api.post<{ ok: boolean; config: WidgetConfigParsed }>('/api/admin/config', {
    ...draft,
    show_variants: false,
  });
}
