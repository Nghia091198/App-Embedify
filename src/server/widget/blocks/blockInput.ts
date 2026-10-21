import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import type { WidgetBlockInput } from '../../../shared/types/widget.js';

/** Đọc mảng block từ body POST /api/admin/blocks — chuẩn hoá & giới hạn giá trị. Hàm thuần, chưa gọi Haravan. */

const GRID_DESKTOP_COLS = [2, 3, 4, 5] as const;
const GRID_MOBILE_COLS = [1, 2] as const;
const DEFAULT_GRID_DESKTOP_COLS = 4;
const DEFAULT_GRID_MOBILE_COLS = 2;
const GAP_PX = { min: 8, max: 48, fallback: 12 } as const;
const DEFAULT_SLIDER_DESKTOP_COUNT = 4;
const DEFAULT_SLIDER_MOBILE_COUNT = 1.5;
const DEFAULT_POSITION = 'end';

function pickAllowed<T extends number>(value: number, allowed: readonly T[], fallback: T): T {
  return (allowed as readonly number[]).includes(value) ? (value as T) : fallback;
}

function clampGapPx(n: number): number {
  if (!Number.isFinite(n)) return GAP_PX.fallback;
  return Math.min(GAP_PX.max, Math.max(GAP_PX.min, Math.round(n)));
}

function normalizeTitle(raw: unknown): string | null {
  const trimmed = raw == null ? '' : String(raw).trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toBlockInput(raw: Record<string, unknown>, fallbackIndex: number): WidgetBlockInput {
  return {
    block_index: Number(raw.block_index ?? fallbackIndex),
    title: normalizeTitle(raw.title),
    position: typeof raw.position === 'string' ? raw.position : DEFAULT_POSITION,
    display_type: raw.display_type === 'slider' ? 'slider' : 'grid',
    grid_desktop_cols: pickAllowed(Number(raw.grid_desktop_cols ?? DEFAULT_GRID_DESKTOP_COLS), GRID_DESKTOP_COLS, DEFAULT_GRID_DESKTOP_COLS),
    grid_mobile_cols: pickAllowed(Number(raw.grid_mobile_cols ?? DEFAULT_GRID_MOBILE_COLS), GRID_MOBILE_COLS, DEFAULT_GRID_MOBILE_COLS),
    grid_gap_px: clampGapPx(Number(raw.grid_gap_px ?? GAP_PX.fallback)),
    slider_desktop_count: Number(raw.slider_desktop_count ?? DEFAULT_SLIDER_DESKTOP_COUNT),
    slider_mobile_count: Number(raw.slider_mobile_count ?? DEFAULT_SLIDER_MOBILE_COUNT),
    product_ids: Array.isArray(raw.product_ids) ? raw.product_ids.map(String) : [],
  };
}

export interface BlockLimits {
  maxBlocks: number;
  maxProductsPerBlock: number;
}

export type ParseBlocksResult =
  | { ok: true; blocks: WidgetBlockInput[] }
  | { ok: false; error: typeof ApiErrorCode.TooManyBlocks | typeof ApiErrorCode.TooManyProducts };

/** Kiểm tra giới hạn cho TOÀN BỘ block trước — không gọi Haravan khi request sẽ bị từ chối. */
export function parseBlocksInput(rawBlocks: unknown[], limits: BlockLimits): ParseBlocksResult {
  if (rawBlocks.length > limits.maxBlocks) return { ok: false, error: ApiErrorCode.TooManyBlocks };
  const blocks = rawBlocks.map((b, i) => toBlockInput((b ?? {}) as Record<string, unknown>, i));
  if (blocks.some((b) => b.product_ids.length > limits.maxProductsPerBlock)) {
    return { ok: false, error: ApiErrorCode.TooManyProducts };
  }
  return { ok: true, blocks };
}
