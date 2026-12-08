// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { BlockList } from '@/client/components/editor/BlockList';
import { BlockProductsTab } from '@/client/components/editor/BlockProductsTab';
import type { ProductSuggestions } from '@/client/hooks/useProductSuggestions';
import { WIDGET_DEFAULTS } from '@/shared/constants/widgetDefaults';
import type { ProductSnapshot, WidgetBlockRow } from '@/shared/types/widget';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MAX_BLOCKS = WIDGET_DEFAULTS.MAX_BLOCKS_PER_CONTENT;
const MAX_PRODUCTS = WIDGET_DEFAULTS.MAX_PRODUCTS_PER_BLOCK;

const suggestions: ProductSuggestions = {
  items: [],
  basis: null,
  loading: false,
  analyzing: false,
  failed: false,
  retry: vi.fn(),
};

function block(index: number): WidgetBlockRow {
  return {
    id: `block-${index}`,
    org_id: 'o',
    content_type: 'page',
    content_id: '1',
    block_index: index,
    title: null,
    position: 'end',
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
  } as WidgetBlockRow;
}

function snapshot(index: number): ProductSnapshot {
  return { id: String(1000 + index), title: `Sản phẩm ${index}`, handle: `sp-${index}`, available: true } as ProductSnapshot;
}

async function mountInto(node: React.ReactNode) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  await act(async () => root.render(node));
  return { el, root };
}

describe('editor với giới hạn 10 block / 15 sản phẩm', () => {
  it('hằng số dùng cho editor là 10 và 15', () => {
    expect(MAX_BLOCKS).toBe(10);
    expect(MAX_PRODUCTS).toBe(15);
  });

  it('danh sách có đủ 10 block: hiện đủ 10 thẻ, nhãn 10 / 10, khoá Thêm block và báo rõ lý do', async () => {
    const blocks = Array.from({ length: MAX_BLOCKS }, (_, index) => block(index));
    const { el, root } = await mountInto(
      <BlockList
        blocks={blocks}
        activeBlockId="block-9"
        maxBlocks={MAX_BLOCKS}
        saving={false}
        canSave={false}
        addBlockGate={null}
        haravanHasStaleWidget={false}
        onSelectBlock={vi.fn()}
        onDeleteBlock={vi.fn()}
        onAddBlock={vi.fn()}
        onSaveBeforeAdd={vi.fn()}
        onReviewBeforeAdd={vi.fn()}
        onCleanStaleWidget={vi.fn()}
      />,
    );
    expect(el.textContent).toContain('10 / 10');
    expect(el.querySelectorAll('ul > li')).toHaveLength(10);
    const add = [...el.querySelectorAll('button')].find((button) => button.textContent?.includes('Thêm block')) as HTMLButtonElement;
    expect(add.disabled).toBe(true);
    expect(add.getAttribute('title')).toContain('10');
    await act(async () => root.unmount());
  });

  it('9 block: vẫn còn Thêm block', async () => {
    const { el, root } = await mountInto(
      <BlockList
        blocks={Array.from({ length: MAX_BLOCKS - 1 }, (_, index) => block(index))}
        activeBlockId={null}
        maxBlocks={MAX_BLOCKS}
        saving={false}
        canSave={false}
        addBlockGate={null}
        haravanHasStaleWidget={false}
        onSelectBlock={vi.fn()}
        onDeleteBlock={vi.fn()}
        onAddBlock={vi.fn()}
        onSaveBeforeAdd={vi.fn()}
        onReviewBeforeAdd={vi.fn()}
        onCleanStaleWidget={vi.fn()}
      />,
    );
    const add = [...el.querySelectorAll('button')].find((button) => button.textContent?.includes('Thêm block')) as HTMLButtonElement;
    expect(add.disabled).toBe(false);
    await act(async () => root.unmount());
  });

  it('block có đủ 15 sản phẩm: hiện 15 / 15, khoá Xem thêm sản phẩm, vẫn xoá và sắp xếp được', async () => {
    const products = Array.from({ length: MAX_PRODUCTS }, (_, index) => snapshot(index));
    const onRemove = vi.fn();
    const { el, root } = await mountInto(
      <BlockProductsTab
        ordinal={1}
        products={products}
        maxProducts={MAX_PRODUCTS}
        suggestions={suggestions}
        onAddItem={vi.fn()}
        onRemove={onRemove}
        onReorder={vi.fn()}
      />,
    );
    expect(el.textContent).toContain('15 / 15');
    expect(el.querySelectorAll('ul[aria-label="Sản phẩm trong block"] > li')).toHaveLength(15);
    const add = [...el.querySelectorAll('button')].find((button) => button.textContent?.includes('Xem thêm sản phẩm')) as HTMLButtonElement;
    expect(add.disabled).toBe(true);
    await act(async () => (el.querySelector('[aria-label="Xóa Sản phẩm 3 khỏi block"]') as HTMLButtonElement).click());
    expect(onRemove).toHaveBeenCalledWith('1003');
    await act(async () => root.unmount());
  });

  it('14 sản phẩm: vẫn còn chỗ để thêm', async () => {
    const { el, root } = await mountInto(
      <BlockProductsTab
        ordinal={1}
        products={Array.from({ length: MAX_PRODUCTS - 1 }, (_, index) => snapshot(index))}
        maxProducts={MAX_PRODUCTS}
        suggestions={suggestions}
        onAddItem={vi.fn()}
        onRemove={vi.fn()}
        onReorder={vi.fn()}
      />,
    );
    const add = [...el.querySelectorAll('button')].find((button) => button.textContent?.includes('Xem thêm sản phẩm')) as HTMLButtonElement;
    expect(add.disabled).toBe(false);
    await act(async () => root.unmount());
  });
});
