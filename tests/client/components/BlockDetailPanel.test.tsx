// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BlockDetailPanel } from '@/client/components/editor/BlockDetailPanel';
import type { ProductSuggestions } from '@/client/hooks/useProductSuggestions';
import type { WidgetBlockRow } from '@/shared/types/widget';

const { listProducts, listProductCollections } = vi.hoisted(() => ({ listProducts: vi.fn(), listProductCollections: vi.fn() }));
vi.mock('@/client/services/productsService', () => ({ listProducts, listProductCollections }));

const { pickerProps } = vi.hoisted(() => ({ pickerProps: vi.fn() }));
const lastPickerProps = () => pickerProps.mock.calls.at(-1)?.[0] as Record<string, unknown> | undefined;
vi.mock('@/client/components/editor/ProductPickerDialog', () => ({
  ProductPickerDialog: (props: Record<string, unknown>) => {
    pickerProps(props);
    return <section data-testid="picker" aria-label="Thêm sản phẩm vào block" />;
  },
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const suggestions: ProductSuggestions = { items: [], basis: null, loading: false, analyzing: false, failed: false, retry: vi.fn() };

function block(productCount: number): WidgetBlockRow {
  const products = Array.from({ length: productCount }, (_, index) => ({ id: `p${index}`, title: `Sản phẩm ${index}` }));
  return {
    id: 'b1',
    org_id: 'o',
    content_type: 'article',
    content_id: '1',
    block_index: 0,
    title: null,
    position: 'end',
    display_type: 'grid',
    grid_desktop_cols: 4,
    grid_mobile_cols: 2,
    grid_gap_px: 12,
    slider_desktop_count: 4,
    slider_mobile_count: 1.5,
    product_ids: products.map((product) => product.id),
    products_cache: products,
    created_at: '',
    updated_at: '',
  } as WidgetBlockRow;
}

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.clearAllMocks();
  listProductCollections.mockResolvedValue({
    ok: true,
    status: 200,
    data: { items: [{ id: 'c1', title: 'Áo', handle: 'ao' }, { id: 'c2', title: 'Quần', handle: 'quan' }] },
  });
  listProducts.mockResolvedValue({
    ok: true,
    status: 200,
    data: {
      has_more: false,
      items: [
        { id: 'q1', title: 'Quần jean', handle: 'q1', price: '199.000 ₫', thumbnail: null },
        { id: 'p0', title: 'Sản phẩm 0', handle: 'p0', price: '99.000 ₫', thumbnail: null },
      ],
    },
  });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

async function mount(productCount: number, onAddItem = vi.fn()) {
  await act(async () =>
    root.render(
      <BlockDetailPanel
        block={block(productCount)}
        ordinal={2}
        positionOptions={[]}
        maxProducts={12}
        suggestions={suggestions}
        onChange={vi.fn()}
        onDelete={vi.fn()}
        onRemoveProduct={vi.fn()}
        onReorderProducts={vi.fn()}
        onAddItem={onAddItem}
      />,
    ),
  );
}

const configButton = () => host.querySelector('button[aria-label="Cấu hình block 2"]') as HTMLButtonElement;
const productTabs = () => host.querySelector('[role="tablist"][aria-label="Sản phẩm của block"]');
const configSection = () => host.querySelector('section[aria-label="Cấu hình block 2"]');

describe('BlockDetailPanel', () => {
  it('nút cấu hình là icon nằm ngay trước nút xoá, có nhãn "Cấu hình block {n}" khi hover', async () => {
    await mount(1);
    const deleteButton = host.querySelector('button[aria-label="Xóa block"]');
    expect(configButton().parentElement?.nextElementSibling?.contains(deleteButton)).toBe(true);
    expect(configButton().parentElement?.querySelector('[role="tooltip"]')?.textContent).toBe('Cấu hình block 2');
  });

  it('bấm icon cấu hình mở phần cấu hình hiển thị, bấm lại hoặc "Về sản phẩm" quay về nhóm sản phẩm', async () => {
    await mount(1);
    await act(async () => configButton().click());
    expect(configButton().getAttribute('aria-pressed')).toBe('true');
    expect(configSection()).not.toBeNull();
    expect(productTabs()).toBeNull();
    await act(async () => configButton().click());
    expect(configSection()).toBeNull();
    await act(async () => configButton().click());
    const back = [...host.querySelectorAll('button')].find((button) => button.textContent?.includes('Về sản phẩm'));
    await act(async () => back?.click());
    expect(productTabs()).not.toBeNull();
  });

  it('hai tab Sản phẩm / Nhóm sản phẩm, mỗi tab có số đếm (số sản phẩm trong block, số nhóm của shop); mặc định ở tab Sản phẩm', async () => {
    await mount(2);
    const tabs = [...host.querySelectorAll('[role="tab"]')];
    await act(async () => Promise.resolve());
    expect(tabs.map((tab) => tab.querySelector('[data-tab-label]')?.textContent)).toEqual(['Sản phẩm', 'Nhóm sản phẩm']);
    expect(tabs.map((tab) => tab.querySelector('[data-tab-count]')?.textContent)).toEqual(['2', '2']);
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true');
    expect(host.querySelector('ul[aria-label="Sản phẩm trong block"]')).not.toBeNull();
  });

  it('tab Nhóm sản phẩm: liệt kê nhóm, bấm một nhóm mở popup thêm sản phẩm đã chọn sẵn đúng nhóm đó', async () => {
    await mount(1);
    await act(async () => (host.querySelectorAll('[role="tab"]')[1] as HTMLButtonElement).click());
    await act(async () => Promise.resolve());
    const groups = [...host.querySelectorAll('ul[aria-label="Nhóm sản phẩm"] > li > button')] as HTMLButtonElement[];
    expect(groups.map((group) => group.querySelector('[data-collection-title]')?.textContent)).toEqual(['Áo', 'Quần']);
    expect(listProducts).not.toHaveBeenCalled();
    await act(async () => groups[1]?.click());
    expect(pickerProps).toHaveBeenLastCalledWith(expect.objectContaining({ ordinal: 2, initialCollectionId: 'c2' }));
    expect(document.body.querySelector('[data-testid="picker"]')).not.toBeNull();
    await act(async () => (lastPickerProps()?.onClose as () => void)());
    expect(document.body.querySelector('[data-testid="picker"]')).toBeNull();
  });

  it('block trống: thẻ ghi "Click vào để thêm sản phẩm vào Block {n}", bấm vào thẻ mở popup thêm sản phẩm', async () => {
    await mount(0);
    const card = [...host.querySelectorAll('button')].find((button) => button.textContent?.includes('Block này chưa có sản phẩm'));
    expect(card?.textContent).toContain('Click vào để thêm sản phẩm vào Block 2');
    expect(host.querySelector('[aria-label="Thêm sản phẩm vào block"]')).toBeNull();
    await act(async () => card?.click());
    expect(host.querySelector('[aria-label="Thêm sản phẩm vào block"]')).not.toBeNull();
  });
});
