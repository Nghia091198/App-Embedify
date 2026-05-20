import { haravanJson } from './haravanApi.js';
import type { WidgetContentType } from '../types/widget.js';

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

/** Endpoint metafield theo content type */
function metafieldEndpoint(type: WidgetContentType, contentId: string, blogId?: string): string {
  if (type === 'page') return `/web/pages/${contentId}/metafields`;
  if (type === 'article') return `/web/blogs/${blogId ?? '0'}/articles/${contentId}/metafields`;
  if (type === 'product') return `/com/products/${contentId}/metafields`;
  throw new Error(`Unsupported content type: ${type}`);
}

interface HaravanMetafield {
  id?: number;
  namespace: string;
  key: string;
  value: string;
  value_type?: string;
}

/** Đọc tất cả metafields của content, trả về metafield `wgt.blocks` nếu có */
export async function getWidgetMetafield(
  accessToken: string,
  type: WidgetContentType,
  contentId: string,
  blogId?: string,
): Promise<{ id?: number; blocks: MetafieldBlockConfig[] } | null> {
  const endpoint = metafieldEndpoint(type, contentId, blogId);
  const { ok, data } = await haravanJson<{ metafields?: HaravanMetafield[] }>(
    `${endpoint}.json`,
    accessToken,
  );
  if (!ok || !data?.metafields) return null;
  const mf = data.metafields.find((m) => m.namespace === WG_MF_NAMESPACE && m.key === WG_MF_KEY);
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
  const endpoint = metafieldEndpoint(type, contentId, blogId);
  const value = JSON.stringify(blocks);

  if (Buffer.byteLength(value, 'utf8') > 60_000) {
    return { ok: false, message: 'metafield_value_too_large' };
  }

  const existing = await getWidgetMetafield(accessToken, type, contentId, blogId);

  if (existing?.id) {
    const { ok, status, rawText } = await haravanJson(
      `${endpoint}/${existing.id}.json`,
      accessToken,
      {
        method: 'PUT',
        body: JSON.stringify({
          metafield: { id: existing.id, value, value_type: 'string' },
        }),
      },
    );
    if (!ok) return { ok: false, message: `put_metafield_failed:${status}:${rawText.slice(0, 200)}` };
    return { ok: true };
  }

  const { ok, status, rawText } = await haravanJson(`${endpoint}.json`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      metafield: {
        namespace: WG_MF_NAMESPACE,
        key: WG_MF_KEY,
        value,
        value_type: 'string',
      },
    }),
  });
  if (!ok) return { ok: false, message: `post_metafield_failed:${status}:${rawText.slice(0, 200)}` };
  return { ok: true };
}

/** Xóa metafield `wgt.blocks` (khi uninstall hoặc xóa hết blocks) */
export async function deleteWidgetMetafield(
  accessToken: string,
  type: WidgetContentType,
  contentId: string,
  blogId?: string,
): Promise<void> {
  const endpoint = metafieldEndpoint(type, contentId, blogId);
  const existing = await getWidgetMetafield(accessToken, type, contentId, blogId);
  if (!existing?.id) return;
  await haravanJson(`${endpoint}/${existing.id}.json`, accessToken, { method: 'DELETE' });
}
