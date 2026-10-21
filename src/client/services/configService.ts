import { api } from '@/client/lib/apiClient';
import { ApiRoute } from '@/shared/constants/apiRoutes';
import { CONTENT_TYPES } from '@/shared/constants/contentType';
import type { AdminConfigResponse } from '@/shared/types/adminApi';
import type { WidgetConfigParsed, WidgetContentType } from '@/shared/types/widget';

/** Cấu hình widget của shop (trang Thiết lập) + loại nội dung nào đã có block. */

export type ConfiguredBlocksByType = Record<WidgetContentType, boolean>;

export interface AdminConfig {
  config: WidgetConfigParsed | null;
  configuredBlocks: ConfiguredBlocksByType;
}

function configuredBlocksFrom(raw: AdminConfigResponse['configured_blocks']): ConfiguredBlocksByType {
  return Object.fromEntries(CONTENT_TYPES.map((type) => [type, Boolean(raw?.[type])])) as ConfiguredBlocksByType;
}

export const NO_CONFIGURED_BLOCKS: ConfiguredBlocksByType = configuredBlocksFrom(undefined);

/** Lỗi → config null (màn hình hiện trạng thái đang tải / mặc định), không ném lỗi. */
export async function getConfig(): Promise<AdminConfig> {
  const r = await api.get<AdminConfigResponse>(ApiRoute.AdminConfig, { cache: 'no-store' });
  if (!r.ok || !r.data) return { config: null, configuredBlocks: NO_CONFIGURED_BLOCKS };
  return {
    config: r.data.config ?? null,
    configuredBlocks: configuredBlocksFrom(r.data.configured_blocks),
  };
}

/** Lưu toàn bộ bản nháp. `show_variants` luôn tắt — chọn biến thể chưa hỗ trợ trên storefront. */
export function saveConfig(draft: WidgetConfigParsed) {
  return api.post<{ ok: boolean; config: WidgetConfigParsed }>(ApiRoute.AdminConfig, {
    ...draft,
    show_variants: false,
  });
}
