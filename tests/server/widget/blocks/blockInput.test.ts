import { describe, expect, it } from 'vitest';
import { parseBlocksInput } from '@/server/widget/blocks/blockInput';

const LIMITS = { maxBlocks: 3, maxProductsPerBlock: 2 };

describe('parseBlocksInput', () => {
  it('chuẩn hoá giá trị: cột ngoài danh sách cho phép → mặc định, gap bị kẹp, title rỗng → null', () => {
    const r = parseBlocksInput(
      [{ title: '  ', display_type: 'slider', grid_desktop_cols: 7, grid_mobile_cols: 3, grid_gap_px: 200, product_ids: [1, '2'] }],
      LIMITS,
    );
    expect(r).toEqual({
      ok: true,
      blocks: [
        {
          block_index: 0,
          title: null,
          position: 'end',
          display_type: 'slider',
          grid_desktop_cols: 4,
          grid_mobile_cols: 2,
          grid_gap_px: 48,
          slider_desktop_count: 4,
          slider_mobile_count: 1.5,
          product_ids: ['1', '2'],
        },
      ],
    });
  });

  it('giữ giá trị hợp lệ; display_type lạ → grid', () => {
    const r = parseBlocksInput(
      [{ block_index: 5, title: ' Bán chạy ', position: 'start', display_type: 'x', grid_desktop_cols: 3, grid_mobile_cols: 1, grid_gap_px: 3 }],
      LIMITS,
    );
    expect(r.ok && r.blocks[0]).toMatchObject({
      block_index: 5,
      title: 'Bán chạy',
      position: 'start',
      display_type: 'grid',
      grid_desktop_cols: 3,
      grid_mobile_cols: 1,
      grid_gap_px: 8,
      product_ids: [],
    });
  });

  it('quá số block → too_many_blocks', () => {
    expect(parseBlocksInput([{}, {}, {}, {}], LIMITS)).toEqual({ ok: false, error: 'too_many_blocks' });
  });

  it('block nào quá số sản phẩm → too_many_products (kiểm tra hết trước khi gọi Haravan)', () => {
    expect(parseBlocksInput([{ product_ids: ['1'] }, { product_ids: ['1', '2', '3'] }], LIMITS)).toEqual({
      ok: false,
      error: 'too_many_products',
    });
  });
});
