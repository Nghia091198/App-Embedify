// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';

const { listProducts, listProductCollections } = vi.hoisted(() => ({
  listProducts: vi.fn(),
  listProductCollections: vi.fn(),
}));
vi.mock('@/client/services/productsService', () => ({ listProducts, listProductCollections }));

import { BlockProductsTab } from '@/client/components/editor/BlockProductsTab';
import type { ProductSnapshot } from '@/shared/types/widget';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
globalThis.IntersectionObserver = class {
  observe() {}
  disconnect() {}
  unobserve() {}
  takeRecords() {
    return [];
  }
} as unknown as typeof IntersectionObserver;

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 400)); });
const NO_SUGGESTIONS = { items: [], basis: null, loading: false, analyzing: false, failed: false, retry: vi.fn() };

const ITEMS = [
  { id: '1', title: 'Quần legging', price: '499.000 ₫', available: true, published: true, handle: 'a' },
  { id: '2', title: 'Dây kháng lực', price: '159.000 ₫', available: false, published: true, handle: 'b' },
];

function product(id: string, title: string): ProductSnapshot {
  return { id, title, available: true, formatted_price: '100.000 ₫', featured_image: null } as unknown as ProductSnapshot;
}

async function mount(props: { products?: ProductSnapshot[]; maxProducts?: number } = {}) {
  const onAddItem = vi.fn();
  const onRemove = vi.fn();
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  await act(async () =>
    root.render(
      <BlockProductsTab
        products={props.products ?? []}
        maxProducts={props.maxProducts ?? 12}
        suggestions={NO_SUGGESTIONS}
        onAddItem={onAddItem}
        onRemove={onRemove}
        onReorder={vi.fn()}
      />,
    ),
  );
  return { el, root, onAddItem, onRemove };
}

const byText = (el: ParentNode, selector: string, text: string) =>
  [...el.querySelectorAll(selector)].find((node) => node.textContent?.includes(text)) as HTMLElement | undefined;

async function openPicker(el: HTMLElement) {
  await act(async () => byText(el, 'button', 'Tìm sản phẩm khác')?.click() ?? byText(el, 'button', 'Thêm sản phẩm')?.click());
  await flush();
}

describe('Thêm sản phẩm ngay trong cột phải', () => {
  it('mở khu thêm sản phẩm tại chỗ, không có hộp thoại, và tải danh sách', async () => {
    listProducts.mockReset();
    listProductCollections.mockReset();
    listProducts.mockResolvedValue({ ok: true, data: { items: ITEMS, has_more: false } });
    listProductCollections.mockResolvedValue({ ok: true, data: { items: [] } });
    const { el, root } = await mount();
    expect(el.querySelector('[role="dialog"]')).toBeNull();
    await openPicker(el);
    expect(el.querySelector('section[aria-label="Thêm sản phẩm vào block"]')).not.toBeNull();
    expect(el.querySelector('[role="dialog"]')).toBeNull();
    expect(el.textContent).toContain('Quần legging');
    expect(el.textContent).toContain('Còn hàng');
    expect(el.textContent).toContain('Hết hàng');
    await act(async () => root.unmount());
  });

  it('bấm Thêm thì thêm ngay, hiện thanh Hoàn tác và hoàn tác được', async () => {
    listProducts.mockReset();
    listProductCollections.mockResolvedValue({ ok: true, data: { items: [] } });
    listProducts.mockResolvedValue({ ok: true, data: { items: ITEMS, has_more: false } });
    const { el, root, onAddItem, onRemove } = await mount();
    await openPicker(el);
    await act(async () => (el.querySelector('[aria-label="Thêm Quần legging vào block"]') as HTMLButtonElement).click());
    expect(onAddItem).toHaveBeenCalledWith(expect.objectContaining({ id: '1' }));
    expect(el.textContent).toContain('Đã thêm');
    await act(async () => byText(el, 'button', 'Hoàn tác')?.click());
    expect(onRemove).toHaveBeenCalledWith('1');
    expect(byText(el, 'button', 'Hoàn tác')).toBeUndefined();
    await act(async () => root.unmount());
  });

  it('sản phẩm đã có trong block hiện Đã thêm, không có nút Thêm', async () => {
    listProducts.mockReset();
    listProductCollections.mockResolvedValue({ ok: true, data: { items: [] } });
    listProducts.mockResolvedValue({ ok: true, data: { items: ITEMS, has_more: false } });
    const { el, root } = await mount({ products: [product('1', 'Quần legging')] });
    await openPicker(el);
    expect(el.querySelector('[aria-label="Thêm Quần legging vào block"]')).toBeNull();
    expect(el.querySelector('[aria-label="Thêm Dây kháng lực vào block"]')).not.toBeNull();
    await act(async () => root.unmount());
  });

  it('block đầy thì khoá nút Thêm và báo rõ', async () => {
    listProducts.mockReset();
    listProductCollections.mockResolvedValue({ ok: true, data: { items: [] } });
    listProducts.mockResolvedValue({ ok: true, data: { items: ITEMS, has_more: false } });
    const { el, root } = await mount({ products: [product('9', 'Khác')], maxProducts: 1 });
    expect(byText(el, 'button', 'Thêm sản phẩm')?.hasAttribute('disabled')).toBe(true);
    await act(async () => root.unmount());

    const second = await mount({ products: [product('9', 'Khác')], maxProducts: 2 });
    await openPicker(second.el);
    await act(async () => (second.el.querySelector('[aria-label="Thêm Quần legging vào block"]') as HTMLButtonElement).click());
    expect(second.onAddItem).toHaveBeenCalledTimes(1);
    await act(async () => second.root.unmount());
  });

  it('lọc Còn hàng / Hết hàng gửi tham số stock lên API và về trang 1', async () => {
    listProducts.mockReset();
    listProductCollections.mockResolvedValue({ ok: true, data: { items: [] } });
    listProducts.mockResolvedValue({ ok: true, data: { items: ITEMS, has_more: false } });
    const { el, root } = await mount();
    await openPicker(el);
    expect(listProducts.mock.calls.at(-1)?.[0].stock).toBe('all');
    await act(async () => byText(el, '[aria-label="Lọc theo tồn kho"] button', 'Còn hàng')?.click());
    await flush();
    expect(listProducts.mock.calls.at(-1)?.[0]).toMatchObject({ stock: 'in', page: 1 });
    await act(async () => byText(el, '[aria-label="Lọc theo tồn kho"] button', 'Hết hàng')?.click());
    await flush();
    expect(listProducts.mock.calls.at(-1)?.[0]).toMatchObject({ stock: 'out', page: 1 });
    await act(async () => root.unmount());
  });

  it('gõ từ khoá gửi q lên API sau khi dừng gõ; nút xoá trả về rỗng', async () => {
    listProducts.mockReset();
    listProductCollections.mockResolvedValue({ ok: true, data: { items: [] } });
    listProducts.mockResolvedValue({ ok: true, data: { items: ITEMS, has_more: false } });
    const { el, root } = await mount();
    await openPicker(el);
    const input = el.querySelector('input[aria-label="Tìm sản phẩm"]') as HTMLInputElement;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    await act(async () => {
      setValue?.call(input, 'legging');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await flush();
    expect(listProducts.mock.calls.at(-1)?.[0]).toMatchObject({ q: 'legging', page: 1 });
    await act(async () => (el.querySelector('[aria-label="Xoá từ khoá"]') as HTMLButtonElement).click());
    await flush();
    expect(listProducts.mock.calls.at(-1)?.[0].q).toBe('');
    await act(async () => root.unmount());
  });

  it('lỗi tải thì báo và thử lại được; không có sản phẩm thì báo rỗng', async () => {
    listProducts.mockReset();
    listProductCollections.mockResolvedValue({ ok: true, data: { items: [] } });
    listProducts.mockResolvedValue({ ok: false, data: null });
    const { el, root } = await mount();
    await openPicker(el);
    expect(el.textContent).toContain('Không tải được danh sách sản phẩm');
    listProducts.mockResolvedValue({ ok: true, data: { items: [], has_more: false } });
    await act(async () => byText(el, 'button', 'Thử lại')?.click());
    await flush();
    expect(el.textContent).toContain('Không có sản phẩm phù hợp');
    await act(async () => root.unmount());
  });

  it('thu gọn khu thêm sản phẩm trả lại nút Thêm sản phẩm', async () => {
    listProducts.mockReset();
    listProductCollections.mockResolvedValue({ ok: true, data: { items: [] } });
    listProducts.mockResolvedValue({ ok: true, data: { items: ITEMS, has_more: false } });
    const { el, root } = await mount({ products: [product('9', 'Khác')] });
    await openPicker(el);
    await act(async () => (el.querySelector('[aria-label="Thu gọn khu thêm sản phẩm"]') as HTMLButtonElement).click());
    expect(el.querySelector('section[aria-label="Thêm sản phẩm vào block"]')).toBeNull();
    expect(byText(el, 'button', 'Thêm sản phẩm')).toBeDefined();
    await act(async () => root.unmount());
  });

  it('ô Nhóm nằm trên thanh tìm kiếm và chiếm hết chiều ngang', async () => {
    listProducts.mockReset();
    listProductCollections.mockResolvedValue({ ok: true, data: { items: [{ id: '5', title: 'Quần áo', handle: 'qa' }] } });
    listProducts.mockResolvedValue({ ok: true, data: { items: ITEMS, has_more: false } });
    const { el, root } = await mount();
    await openPicker(el);
    const section = el.querySelector('section[aria-label="Thêm sản phẩm vào block"]') as HTMLElement;
    const groupTrigger = section.querySelector('button[aria-haspopup="listbox"]') as HTMLButtonElement;
    const search = section.querySelector('input[aria-label="Tìm sản phẩm"]') as HTMLInputElement;
    expect(groupTrigger.className).toContain('w-full');
    expect(groupTrigger.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await act(async () => root.unmount());
  });
});