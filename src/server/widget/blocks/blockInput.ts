import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { type BlockInput, blocksInputSchema } from '../../../shared/schemas/blocks.js';

/** Giới hạn theo cấu hình shop — đọc lúc chạy nên không nằm trong schema. */
export interface BlockLimits {
  maxBlocks: number;
  maxProductsPerBlock: number;
}

export type ParseBlocksResult =
  | { ok: true; blocks: BlockInput[] }
  | { ok: false; error: typeof ApiErrorCode.TooManyBlocks | typeof ApiErrorCode.TooManyProducts };

/** Chuẩn hoá (blocksInputSchema) rồi kiểm tra giới hạn cho TOÀN BỘ block — chưa gọi Haravan. */
export function parseBlocksInput(rawBlocks: unknown[], limits: BlockLimits): ParseBlocksResult {
  if (rawBlocks.length > limits.maxBlocks) return { ok: false, error: ApiErrorCode.TooManyBlocks };
  const blocks = blocksInputSchema.parse(rawBlocks);
  if (blocks.some((b) => b.product_ids.length > limits.maxProductsPerBlock)) {
    return { ok: false, error: ApiErrorCode.TooManyProducts };
  }
  return { ok: true, blocks };
}
