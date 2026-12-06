import { describe, expect, it } from 'vitest';
import {
  buildOutlineModel,
  outOfStockCount,
  positionLabel,
  StepDirection,
  stepBlockPosition,
} from '@/client/lib/outlineModel';
import type { ProductSnapshot, WidgetBlockRow } from '@/shared/types/widget';

function block(id: string, position: string, blockIndex: number, extra: Partial<WidgetBlockRow> = {}): WidgetBlockRow {
  return {
    id,
    org_id: 'o',
    content_type: 'article',
    content_id: '1',
    block_index: blockIndex,
    title: null,
    position,
    display_type: 'grid',
    grid_desktop_cols: 4,
    grid_mobile_cols: 2,
    grid_gap_px: 12,
    slider_desktop_count: 4,
    slider_mobile_count: 1.5,
    product_ids: [],
    products_cache: [],
    created_at: '',
    updated_at: '',
    ...extra,
  };
}

const BODY = '<p>Đoạn một</p><p>Đoạn hai</p><p>Đoạn ba</p>';

const ids = (blocks: Array<{ block: WidgetBlockRow }>) => blocks.map((b) => b.block.id);

describe('buildOutlineModel', () => {
  it('thân bài rỗng và không có block thì mọi nhóm rỗng', () => {
    expect(buildOutlineModel('', [])).toEqual({ start: [], paragraphs: [], end: [] });
  });

  it('liệt kê từng đoạn kèm trích đoạn, đúng theo paragraphSlots', () => {
    const model = buildOutlineModel(BODY, []);
    expect(model.paragraphs.map((p) => [p.n, p.position, p.excerpt])).toEqual([
      [1, 'after_p_1', 'Đoạn một'],
      [2, 'after_p_2', 'Đoạn hai'],
      [3, 'after_p_3', 'Đoạn ba'],
    ]);
  });

  it('xếp block vào đúng khe: đầu bài, sau đoạn, cuối bài', () => {
    const model = buildOutlineModel(BODY, [
      block('a', 'end', 0),
      block('b', 'start', 1),
      block('c', 'after_p_2', 2),
      block('d', 'after_p_1', 3),
    ]);
    expect(ids(model.start)).toEqual(['b']);
    expect(model.paragraphs.map((p) => ids(p.blocks))).toEqual([['d'], ['c'], []]);
    expect(ids(model.end)).toEqual(['a']);
  });

  it('trong cùng một khe, xếp theo block_index tăng dần (không theo thứ tự mảng)', () => {
    const model = buildOutlineModel(BODY, [
      block('x', 'after_p_1', 5),
      block('y', 'after_p_1', 1),
      block('z', 'after_p_1', 3),
    ]);
    expect(ids(model.paragraphs[0]!.blocks)).toEqual(['y', 'z', 'x']);
  });

  it('cùng block_index thì giữ thứ tự mảng', () => {
    const model = buildOutlineModel(BODY, [block('p', 'end', 0), block('q', 'end', 0)]);
    expect(ids(model.end)).toEqual(['p', 'q']);
  });

  it('số thứ tự block theo vị trí trong mảng, kể cả khi khác khe', () => {
    const model = buildOutlineModel(BODY, [block('a', 'end', 0), block('b', 'start', 1), block('c', 'end', 2)]);
    expect(model.start[0]?.ordinal).toBe(2);
    expect(model.end.map((b) => [b.block.id, b.ordinal])).toEqual([
      ['a', 1],
      ['c', 3],
    ]);
  });

  it('vị trí không hợp lệ chuyển xuống cuối bài, xen theo block_index với block cuối bài', () => {
    const model = buildOutlineModel(BODY, [
      block('late', 'end', 4),
      block('far', 'after_p_9', 1),
      block('odd', 'giua-bai', 2),
      block('blank', '', 0),
    ]);
    expect(ids(model.end)).toEqual(['blank', 'far', 'odd', 'late']);
    expect(model.start).toEqual([]);
    expect(model.paragraphs.every((p) => p.blocks.length === 0)).toBe(true);
  });

  it('thân bài không có đoạn nào thì after_p_N đều là không hợp lệ, xuống cuối bài', () => {
    const model = buildOutlineModel('<div>không có thẻ p</div>', [block('a', 'after_p_1', 0), block('b', 'start', 1)]);
    expect(model.paragraphs).toEqual([]);
    expect(ids(model.end)).toEqual(['a']);
    expect(ids(model.start)).toEqual(['b']);
  });

  it('mã widget cũ trong body không làm lệch cách đếm đoạn', () => {
    const body = '<p>A</p><!--wg:iframe-widget:0--><div class="x"><p>trong widget</p></div><!--/wg:iframe-widget:0--><p>B</p>';
    const model = buildOutlineModel(body, [block('a', 'after_p_2', 0)]);
    expect(model.paragraphs.map((p) => p.excerpt)).toEqual(['A', 'B']);
    expect(ids(model.paragraphs[1]!.blocks)).toEqual(['a']);
  });

  it('body null hoặc undefined không gây lỗi', () => {
    expect(buildOutlineModel(undefined as unknown as string, [block('a', 'end', 0)]).end).toHaveLength(1);
  });
});

describe('stepBlockPosition', () => {
  const order = ['start', 'after_p_1', 'after_p_2', 'end'];

  it('sang vị trí liền trước hoặc liền sau', () => {
    expect(stepBlockPosition(order, 'after_p_1', StepDirection.Up)).toBe('start');
    expect(stepBlockPosition(order, 'after_p_1', StepDirection.Down)).toBe('after_p_2');
  });

  it('chạm đầu hoặc cuối thì giữ nguyên', () => {
    expect(stepBlockPosition(order, 'start', StepDirection.Up)).toBe('start');
    expect(stepBlockPosition(order, 'end', StepDirection.Down)).toBe('end');
  });

  it('vị trí không có trong danh sách coi như cuối bài', () => {
    expect(stepBlockPosition(order, 'after_p_9', StepDirection.Up)).toBe('after_p_2');
    expect(stepBlockPosition(order, 'after_p_9', StepDirection.Down)).toBe('end');
  });

  it('danh sách rỗng thì không có vị trí', () => {
    expect(stepBlockPosition([], 'end', StepDirection.Up)).toBeNull();
  });
});

describe('positionLabel', () => {
  it('đặt tên theo vị trí', () => {
    expect(positionLabel('start')).toBe('Đầu bài');
    expect(positionLabel('after_p_3')).toBe('Sau đoạn 3');
    expect(positionLabel('end')).toBe('Cuối bài');
    expect(positionLabel('lung-tung')).toBe('Cuối bài');
    expect(positionLabel('after_p_0')).toBe('Cuối bài');
  });
});

describe('outOfStockCount', () => {
  const product = (available: boolean): ProductSnapshot => ({ id: String(Math.random()), available }) as ProductSnapshot;

  it('đếm sản phẩm available === false trong cache', () => {
    expect(outOfStockCount(block('a', 'end', 0, { products_cache: [product(true), product(false), product(false)] }))).toBe(2);
  });

  it('block rỗng hoặc còn hàng hết thì 0', () => {
    expect(outOfStockCount(block('a', 'end', 0))).toBe(0);
    expect(outOfStockCount(block('a', 'end', 0, { products_cache: [product(true)] }))).toBe(0);
  });
});
