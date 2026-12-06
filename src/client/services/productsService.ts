import { api } from '@/client/lib/apiClient';
import { ApiRoute } from '@/shared/constants/apiRoutes';
import { ProductStockFilter } from '@/shared/constants/productStock';
import type { AdminProductSnapshotsResponse } from '@/shared/types/adminApi';
import type { AdminProductsResponse, ProductCustomCollectionItem, ProductSnapshot } from '@/shared/types/widget';

/** Sản phẩm Haravan cho cột "Chọn sản phẩm" và dữ liệu hiển thị trong block. */

/** Server cắt ở 50 id / request (POST /api/admin/product-snapshots). */
export const MAX_SNAPSHOT_IDS_PER_REQUEST = 50;

export interface ListProductsInput {
  page: number;
  q: string;
  /** Rỗng = mọi nhóm sản phẩm. */
  collectionId: string;
  stock?: ProductStockFilter;
  signal?: AbortSignal;
}

export function listProducts({ page, q, collectionId, stock = ProductStockFilter.All, signal }: ListProductsInput) {
  return api.get<AdminProductsResponse>(ApiRoute.AdminProducts, {
    query: {
      page,
      q,
      ...(collectionId ? { collection_id: collectionId } : {}),
      ...(stock !== ProductStockFilter.All ? { stock } : {}),
    },
    signal,
    cache: 'no-store',
  });
}

export function listProductCollections(signal?: AbortSignal) {
  return api.get<{ items?: ProductCustomCollectionItem[] }>(ApiRoute.AdminProductCollections, {
    signal,
    cache: 'no-store',
  });
}

/** Snapshot đầy đủ (ảnh, giá, biến thể) theo id. Lỗi → mảng rỗng. */
export async function fetchProductSnapshots(ids: string[]): Promise<ProductSnapshot[]> {
  if (ids.length === 0) return [];
  const r = await api.post<AdminProductSnapshotsResponse>(ApiRoute.AdminProductSnapshots, {
    ids: ids.slice(0, MAX_SNAPSHOT_IDS_PER_REQUEST),
  });
  return r.ok ? (r.data?.snapshots ?? []) : [];
}

export async function fetchProductSnapshot(productId: string): Promise<ProductSnapshot | null> {
  return (await fetchProductSnapshots([productId]))[0] ?? null;
}
