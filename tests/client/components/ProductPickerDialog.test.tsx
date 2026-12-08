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
import { ProductPickerDialog } from '@/client/components/editor/ProductPickerDialog';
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
        ordinal={1}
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

const doc = document.body;

const byText = (el: ParentNode, selector: string, text: string) =>
  [...el.querySelectorAll(selector)].find((node) => node.textContent?.includes(text)) as HTMLElement | undefined;

async function openPicker(el: HTMLElement) {
  await act(async () => byText(el, 'button', 'Tìm sản phẩm khác')?.click() ?? byText(el, 'button', 'Xem thêm sản phẩm')?.click());
  await flush();
}

describe('Popup thêm sản phẩm', () => {
  it('bấm Xem thêm sản phẩm mở popup lớn, tải danh sách', async () => {
    listProducts.mockReset();
    listProductCollections.mockReset();
    listProducts.mockResolvedValue({ ok: true, data: { items: ITEMS, has_more: false } });
    listProductCollections.mockResolvedValue({ ok: true, data: { items: [] } });
    const { el, root } = await mount();
    expect(doc.querySelector('[role="dialog"]')).toBeNull();
    await openPicker(el);
    const dialog = doc.querySelector('[role="dialog"][aria-label="Thêm sản phẩm vào block"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(dialog?.textContent).toContain('Thêm sản phẩm vào Block 1');
    expect(el.contains(dialog)).toBe(false);
    expect(doc.textContent).toContain('Quần legging');
    expect(doc.textContent).toContain('Còn hàng');
    expect(doc.textContent).toContain('Hết hàng');
    await act(async () => root.unmount());
  });

  it('bấm Thêm thì thêm ngay, hiện thanh Hoàn tác và hoàn tác được', async () => {
    listProducts.mockReset();
    listProductCollections.mockResolvedValue({ ok: true, data: { items: [] } });
    listProducts.mockResolvedValue({ ok: true, data: { items: ITEMS, has_more: false } });
    const { el, root, onAddItem, onRemove } = await mount();
    await openPicker(el);
    await act(async () => (doc.querySelector('[aria-label="Thêm Quần legging vào block"]') as HTMLButtonElement).click());
    expect(onAddItem).toHaveBeenCalledWith(expect.objectContaining({ id: '1' }));
    expect(doc.textContent).toContain('Đã thêm');
    await act(async () => byText(doc, 'button', 'Hoàn tác')?.click());
    expect(onRemove).toHaveBeenCalledWith('1');
    expect(byText(doc, 'button', 'Hoàn tác')).toBeUndefined();
    await act(async () => root.unmount());
  });

  it('sản phẩm đã có trong block hiện Đã thêm, không có nút Thêm', async () => {
    listProducts.mockReset();
    listProductCollections.mockResolvedValue({ ok: true, data: { items: [] } });
    listProducts.mockResolvedValue({ ok: true, data: { items: ITEMS, has_more: false } });
    const { el, root } = await mount({ products: [product('1', 'Quần legging')] });
    await openPicker(el);
    expect(doc.querySelector('[aria-label="Thêm Quần legging vào block"]')).toBeNull();
    expect(doc.querySelector('[aria-label="Thêm Dây kháng lực vào block"]')).not.toBeNull();
    await act(async () => root.unmount());
  });

  it('block đầy thì khoá nút Thêm và báo rõ', async () => {
    listProducts.mockReset();
    listProductCollections.mockResolvedValue({ ok: true, data: { items: [] } });
    listProducts.mockResolvedValue({ ok: true, data: { items: ITEMS, has_more: false } });
    const { el, root } = await mount({ products: [product('9', 'Khác')], maxProducts: 1 });
    expect(byText(el, 'button', 'Xem thêm sản phẩm')?.hasAttribute('disabled')).toBe(true);
    await act(async () => root.unmount());

    const second = await mount({ products: [product('9', 'Khác')], maxProducts: 2 });
    await openPicker(second.el);
    await act(async () => (doc.querySelector('[aria-label="Thêm Quần legging vào block"]') as HTMLButtonElement).click());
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
    await act(async () => byText(doc, '[aria-label="Lọc theo tồn kho"] button', 'Còn hàng')?.click());
    await flush();
    expect(listProducts.mock.calls.at(-1)?.[0]).toMatchObject({ stock: 'in', page: 1 });
    await act(async () => byText(doc, '[aria-label="Lọc theo tồn kho"] button', 'Hết hàng')?.click());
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
    const input = doc.querySelector('input[aria-label="Tìm sản phẩm"]') as HTMLInputElement;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    await act(async () => {
      setValue?.call(input, 'legging');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await flush();
    expect(listProducts.mock.calls.at(-1)?.[0]).toMatchObject({ q: 'legging', page: 1 });
    await act(async () => (doc.querySelector('[aria-label="Xoá từ khoá"]') as HTMLButtonElement).click());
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
    expect(doc.textContent).toContain('Không tải được danh sách sản phẩm');
    listProducts.mockResolvedValue({ ok: true, data: { items: [], has_more: false } });
    await act(async () => byText(doc, 'button', 'Thử lại')?.click());
    await flush();
    expect(doc.textContent).toContain('Không có sản phẩm phù hợp');
    await act(async () => root.unmount());
  });

  it('đóng popup bằng nút X, nút Xong, phím Esc hoặc bấm ra ngoài', async () => {
    listProducts.mockReset();
    listProductCollections.mockResolvedValue({ ok: true, data: { items: [] } });
    listProducts.mockResolvedValue({ ok: true, data: { items: ITEMS, has_more: false } });
    const { el, root } = await mount({ products: [product('9', 'Khác')] });
    const dialog = () => doc.querySelector('[role="dialog"][aria-label="Thêm sản phẩm vào block"]');
    await openPicker(el);
    await act(async () => (doc.querySelector('[role="dialog"] button[aria-label="Đóng"]') as HTMLButtonElement).click());
    expect(dialog()).toBeNull();
    await openPicker(el);
    await act(async () => byText(doc, '[role="dialog"] button', 'Xong')?.click());
    expect(dialog()).toBeNull();
    await openPicker(el);
    await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(dialog()).toBeNull();
    await openPicker(el);
    await act(async () => (doc.querySelector('[data-picker-backdrop]') as HTMLElement).click());
    expect(dialog()).toBeNull();
    expect(byText(el, 'button', 'Xem thêm sản phẩm')).toBeDefined();
    await act(async () => root.unmount());
  });

  it('ô Nhóm đứng trước thanh tìm kiếm và chiếm hết ô của nó', async () => {
    listProducts.mockReset();
    listProductCollections.mockResolvedValue({ ok: true, data: { items: [{ id: '5', title: 'Quần áo', handle: 'qa' }] } });
    listProducts.mockResolvedValue({ ok: true, data: { items: ITEMS, has_more: false } });
    const { el, root } = await mount();
    await openPicker(el);
    const section = doc.querySelector('[role="dialog"][aria-label="Thêm sản phẩm vào block"]') as HTMLElement;
    const groupTrigger = section.querySelector('button[aria-haspopup="listbox"]') as HTMLButtonElement;
    const search = section.querySelector('input[aria-label="Tìm sản phẩm"]') as HTMLInputElement;
    expect(groupTrigger.className).toContain('w-full');
    expect(groupTrigger.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await act(async () => root.unmount());
  });

  it('mở từ một nhóm: popup chọn sẵn đúng nhóm và tải sản phẩm của nhóm đó', async () => {
    listProducts.mockReset();
    listProductCollections.mockResolvedValue({ ok: true, data: { items: [{ id: '5', title: 'Quần áo', handle: 'qa' }] } });
    listProducts.mockResolvedValue({ ok: true, data: { items: ITEMS, has_more: false } });
    const el = document.createElement('div');
    document.body.appendChild(el);
    const root = createRoot(el);
    await act(async () =>
      root.render(
        <ProductPickerDialog ordinal={3} addedIds={new Set()} full={false} maxProducts={12} initialCollectionId="5" onAdd={vi.fn()} onClose={vi.fn()} />,
      ),
    );
    await flush();
    expect(listProducts.mock.calls[0]?.[0]).toMatchObject({ collectionId: '5', page: 1 });
    expect(doc.querySelector('[role="dialog"] button[aria-haspopup="listbox"]')?.textContent).toContain('Quần áo');
    expect(doc.textContent).toContain('Thêm sản phẩm vào Block 3');
    await act(async () => root.unmount());
  });
});