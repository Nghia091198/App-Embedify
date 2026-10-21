import { createOmniClient } from './omni/omniClient.js';
import type { WidgetContentType } from '../../shared/types/widget.js';

/** Metafield namespace/key cố định cho widget blocks — Haravan: namespace tối thiểu 3 ký tự (không dùng `wg`). */
export const WG_MF_NAMESPACE = 'wgt';
export const WG_MF_KEY = 'blocks';

/** Block config tối thiểu lưu vào metafield — không có products_cache */
export interface MetafieldBlockConfig {
  block_index: number;
  title: string | null;
  position: string;
  display_type: 'grid' | 'slider';
  grid_desktop_cols: 2 | 3 | 4 | 5;
  grid_mobile_cols: 1 | 2;
  grid_gap_px: number;
  slider_desktop_count: number;
  slider_mobile_count: number;
  product_ids: string[];
}

/** Đọc tất cả metafields của content, trả về metafield `wgt.blocks` nếu có */
export async function getWidgetMetafield(
  accessToken: string,
  type: WidgetContentType,
  contentId: string,
  blogId?: string,
): Promise<{ id?: number; blocks: MetafieldBlockConfig[] } | null> {
  const r = await createOmniClient(accessToken).metafields.list(type, contentId, blogId);
  if (!r.ok || !r.data) return null;
  const mf = r.data.find((m) => m.namespace === WG_MF_NAMESPACE && m.key === WG_MF_KEY);
  if (!mf) return { blocks: [] };
  try {
    const parsed = JSON.parse(mf.value) as MetafieldBlockConfig[];
    return { id: mf.id, blocks: Array.isArray(parsed) ? parsed : [] };
  } catch {
    return { id: mf.id, blocks: [] };
  }
}

/** Upsert metafield `wgt.blocks` — tạo mới nếu chưa có, cập nhật nếu đã có */
export async function setWidgetMetafield(
  accessToken: string,
  type: WidgetContentType,
  contentId: string,
  blocks: MetafieldBlockConfig[],
  blogId?: string,
): Promise<{ ok: boolean; message?: string }> {
  const value = JSON.stringify(blocks);
  if (Buffer.byteLength(value, 'utf8') > 60_000) {
    return { ok: false, message: 'metafield_value_too_large' };
  }

  const omni = createOmniClient(accessToken);
  const existing = await getWidgetMetafield(accessToken, type, contentId, blogId);

  if (existing?.id) {
    const r = await omni.metafields.update(type, contentId, blogId, existing.id, { value, value_type: 'string' });
    if (!r.ok) return { ok: false, message: `put_metafield_failed:${r.status}:${r.hint.slice(0, 200)}` };
    return { ok: true };
  }

  const r = await omni.metafields.create(type, contentId, blogId, {
    namespace: WG_MF_NAMESPACE,
    key: WG_MF_KEY,
    value,
    value_type: 'string',
  });
  if (!r.ok) return { ok: false, message: `post_metafield_failed:${r.status}:${r.hint.slice(0, 200)}` };
  return { ok: true };
}

/** Xóa metafield `wgt.blocks` (khi uninstall hoặc xóa hết blocks) */
export async function deleteWidgetMetafield(
  accessToken: string,
  type: WidgetContentType,
  contentId: string,
  blogId?: string,
): Promise<void> {
  const existing = await getWidgetMetafield(accessToken, type, contentId, blogId);
  if (!existing?.id) return;
  await createOmniClient(accessToken).metafields.delete(type, contentId, blogId, existing.id);
}
