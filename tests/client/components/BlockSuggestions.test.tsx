// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { BlockProductsTab } from '@/client/components/editor/BlockProductsTab';
import type { ProductSuggestions } from '@/client/hooks/useProductSuggestions';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const state = (overrides: Partial<ProductSuggestions> = {}): ProductSuggestions => ({
  items: [],
  basis: null,
  loading: false,
  analyzing: false,
  failed: false,
  retry: vi.fn(),
  ...overrides,
});

async function mount(suggestions: ProductSuggestions) {
  const onAddItem = vi.fn();
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  await act(async () =>
    root.render(
      <BlockProductsTab
        ordinal={1}
        products={[]}
        maxProducts={12}
        suggestions={suggestions}
        onAddItem={onAddItem}
        onRemove={vi.fn()}
        onReorder={vi.fn()}
      />,
    ),
  );
  return { el, root, onAddItem };
}

const product = (id: string, title: string) => ({ id, title, handle: id, price: '99.000 ₫', thumbnail: null });

describe('Gợi ý sản phẩm trong block trống', () => {
  it('basis related: tiêu đề theo nội dung bài, mỗi mục có dòng Khớp', async () => {
    const { el, root } = await mount(
      state({
        basis: 'related',
        items: [
          { product: product('1', 'Son dưỡng môi'), score: 6, matched: ['son', 'dưỡng'] },
          { product: product('2', 'Áo'), score: 0, matched: [] },
        ],
      }),
    );
    expect(el.textContent).toContain('Gợi ý theo nội dung bài');
    expect(el.textContent).not.toContain('Sản phẩm mới cập nhật');
    expect(el.textContent).not.toContain('Khớp:');
    expect(el.textContent).not.toContain('son, dưỡng');
    await act(async () => root.unmount());
  });

  it('basis recent: tiêu đề sản phẩm mới cập nhật, không có dòng Khớp', async () => {
    const { el, root } = await mount(state({ basis: 'recent', items: [{ product: product('1', 'Mũ'), score: 0, matched: [] }] }));
    expect(el.textContent).toContain('Sản phẩm mới cập nhật');
    expect(el.textContent).not.toContain('Khớp:');
    await act(async () => root.unmount());
  });

  it('bấm Thêm gọi onAddItem với đúng sản phẩm', async () => {
    const { el, root, onAddItem } = await mount(state({ basis: 'recent', items: [{ product: product('1', 'Mũ'), score: 0, matched: [] }] }));
    await act(async () => (el.querySelector('[aria-label="Thêm Mũ vào block"]') as HTMLButtonElement).click());
    expect(onAddItem).toHaveBeenCalledWith(expect.objectContaining({ id: '1', title: 'Mũ' }));
    await act(async () => root.unmount());
  });

  it('đang tải: có tiêu đề và khung chờ ngay; đang phân tích lần đầu: thông báo hiện cùng khung chờ', async () => {
    const loading = await mount(state({ loading: true }));
    expect(loading.el.textContent).toContain('Gợi ý theo nội dung bài');
    expect(loading.el.querySelectorAll('.h-\\[62px\\]')).toHaveLength(3);
    expect(loading.el.textContent).not.toContain('Đang phân tích');
    await act(async () => loading.root.unmount());

    const analyzing = await mount(state({ loading: true, analyzing: true }));
    expect(analyzing.el.textContent).toContain('Gợi ý theo nội dung bài');
    expect(analyzing.el.textContent).toContain('Đang phân tích danh mục sản phẩm lần đầu...');
    expect(analyzing.el.querySelectorAll('.h-\\[62px\\]')).toHaveLength(3);
    await act(async () => analyzing.root.unmount());
  });

  it('lỗi hiện nút Thử lại; rỗng hiện thông báo không có sản phẩm còn hàng', async () => {
    const retry = vi.fn();
    const failed = await mount(state({ failed: true, retry }));
    expect(failed.el.textContent).toContain('Không tải được gợi ý sản phẩm');
    await act(async () => ([...failed.el.querySelectorAll('button')].find((b) => b.textContent === 'Thử lại') as HTMLButtonElement).click());
    expect(retry).toHaveBeenCalledTimes(1);
    await act(async () => failed.root.unmount());

    const empty = await mount(state({ basis: 'recent' }));
    expect(empty.el.textContent).toContain('Chưa có sản phẩm còn hàng để gợi ý');
    await act(async () => empty.root.unmount());
  });
});
