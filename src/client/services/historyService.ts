import { api } from '@/client/lib/apiClient';
import { ApiRoute } from '@/shared/constants/apiRoutes';
import type { AdminBlockHistoryPage } from '@/shared/types/adminApi';

/** Lịch sử chỉnh sửa block (trang Lịch sử + dropdown trên header). */

export interface BlockHistoryPageInput {
  limit: number;
  offset: number;
}

/** Ném lỗi khi thất bại — dùng trực tiếp làm `fetcher` của useSWRResource. */
export async function fetchBlockHistoryPage({ limit, offset }: BlockHistoryPageInput): Promise<AdminBlockHistoryPage> {
  const r = await api.get<AdminBlockHistoryPage>(ApiRoute.AdminBlockHistory, {
    query: { limit, offset },
    cache: 'no-store',
  });
  if (!r.ok || !r.data) throw new Error(`block_history_failed:${r.status}`);
  return r.data;
}

/** Email người vận hành trong response (server trả cả tên mới và tên cũ). Rỗng → null. */
export function operatorEmailOf(page: AdminBlockHistoryPage): string | null {
  const email = page.operator_email ?? page.shop_email;
  return email ? email : null;
}
