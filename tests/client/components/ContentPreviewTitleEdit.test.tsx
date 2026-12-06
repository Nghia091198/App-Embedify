// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentPreview } from '@/client/components/editor/ContentPreview';
import { PREVIEW_ATTR, type PreviewStorefrontFlags } from '@/client/lib/previewContentHtml';
import type { WidgetBlockRow } from '@/shared/types/widget';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function block(id: string, index: number, title: string | null = null): WidgetBlockRow {
  return {
    id,
    org_id: 'o',
    content_type: 'page',
    content_id: '1',
    block_index: index,
    title,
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

const FLAGS = {
  enable_add_to_cart: true,
  enable_quick_view: false,
  show_price: true,
  show_variants: false,
  show_quantity: false,
  show_product_thumbs: true,
  product_thumb_count: 4,
  enable_contact: false,
  contact_label: 'Liên hệ',
  contact_url: '',
  product_link_base: null,
} as unknown as PreviewStorefrontFlags;

let host: HTMLElement;
let root: Root;
const onActiveBlock = vi.fn();
const onChangeBlock = vi.fn();
const onDeleteBlock = vi.fn();

beforeEach(() => {
  onActiveBlock.mockReset();
  onChangeBlock.mockReset();
  onDeleteBlock.mockReset();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

async function render(blocks: WidgetBlockRow[], readOnly = false) {
  await act(async () =>
    root.render(
      <ContentPreview
        bodyHtml="<p>Một</p><p>Hai</p>"
        blocks={blocks}
        previewFlags={FLAGS}
        activeBlockId={blocks[0]?.id ?? null}
        onActiveBlock={onActiveBlock}
        positionOptions={[]}
        onChangeBlock={onChangeBlock}
        onDeleteBlock={onDeleteBlock}
        previewAppearance={null}
        readOnly={readOnly}
      />,
    ),
  );
}

const labels = () => [...host.querySelectorAll<HTMLElement>(`[${PREVIEW_ATTR.TITLE_EDIT}]`)];

function type(input: HTMLInputElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('sửa tiêu đề block ngay trên xem trước', () => {
  it('mỗi block có nhãn "Block sản phẩm N" bấm được, có con trỏ nhập chữ', async () => {
    await render([block('a', 0), block('b', 1)]);
    expect(labels().map((label) => label.textContent)).toEqual(['Block sản phẩm 1', 'Block sản phẩm 2']);
    expect(labels()[0]?.className).toContain('cursor-text');
  });

  it('bấm nhãn → hiện ô nhập đúng block, chọn block đó, chưa lưu gì', async () => {
    await render([block('a', 0), block('b', 1)]);
    await act(async () => labels()[1]?.click());
    const input = host.querySelector<HTMLInputElement>('input[aria-label="Tiêu đề hiển thị của block 2"]');
    expect(input).not.toBeNull();
    expect(input?.placeholder).toBe('Tiêu đề cho block 2');
    expect(input?.value).toBe('');
    expect(onActiveBlock).toHaveBeenCalledWith('b');
    expect(onChangeBlock).not.toHaveBeenCalled();
  });

  it('gõ và Enter → lưu đúng tiêu đề vào đúng block, giữ nguyên các trường khác', async () => {
    const blocks = [block('a', 0), block('b', 1)];
    await render(blocks);
    await act(async () => labels()[0]?.click());
    const input = host.querySelector('input') as HTMLInputElement;
    await act(async () => {
      type(input, 'Gợi ý hôm nay');
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    });
    expect(onChangeBlock).toHaveBeenCalledExactlyOnceWith('a', { ...blocks[0], title: 'Gợi ý hôm nay' });
  });

  it('icon lưu nằm cuối thanh (sau nút xoá), ẩn cho tới khi tiêu đề khác bản cũ', async () => {
    await render([block('a', 0, 'Cũ')]);
    const chrome = host.querySelector('.wg-admin-block-chrome') as HTMLElement;
    const save = chrome.querySelector<HTMLElement>(`[${PREVIEW_ATTR.TITLE_SAVE}]`) as HTMLElement;
    expect(chrome.lastElementChild).toBe(save);
    expect(save.getAttribute('aria-label')).toBe('Lưu tiêu đề');
    expect(save.style.display).toBe('none');
    await act(async () => labels()[0]?.click());
    const input = host.querySelector('input') as HTMLInputElement;
    await act(async () => type(input, 'Mới'));
    expect(save.style.display).not.toBe('none');
    await act(async () => type(input, 'Cũ'));
    expect(save.style.display).toBe('none');
  });

  it('khác tiêu đề cũ → bấm icon lưu mới lưu; bấm ra ngoài thì chưa lưu', async () => {
    const blocks = [block('a', 0, 'Cũ')];
    await render(blocks);
    await act(async () => labels()[0]?.click());
    const input = host.querySelector('input') as HTMLInputElement;
    await act(async () => type(input, 'Mới'));
    await act(async () => input.dispatchEvent(new FocusEvent('blur')));
    expect(onChangeBlock).not.toHaveBeenCalled();
    expect(host.querySelector('input')).not.toBeNull();
    await act(async () => (host.querySelector(`[${PREVIEW_ATTR.TITLE_SAVE}]`) as HTMLElement).click());
    expect(onChangeBlock).toHaveBeenCalledExactlyOnceWith('a', { ...blocks[0], title: 'Mới' });
  });

  it('block đã có tiêu đề → ô nhập hiện sẵn tiêu đề cũ; Escape không lưu', async () => {
    await render([block('a', 0, 'Tiêu đề cũ')]);
    await act(async () => labels()[0]?.click());
    const input = host.querySelector('input') as HTMLInputElement;
    expect(input.value).toBe('Tiêu đề cũ');
    await act(async () => {
      type(input, 'Khác');
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    expect(onChangeBlock).not.toHaveBeenCalled();
    expect(host.querySelector('input')).toBeNull();
    expect(labels()).toHaveLength(1);
  });

  it('bấm vào chính ô nhập không mở thêm ô nào và không làm mất chữ đang gõ', async () => {
    await render([block('a', 0)]);
    await act(async () => labels()[0]?.click());
    const input = host.querySelector('input') as HTMLInputElement;
    type(input, 'Đang gõ');
    await act(async () => input.click());
    expect(host.querySelectorAll('input')).toHaveLength(1);
    expect((host.querySelector('input') as HTMLInputElement).value).toBe('Đang gõ');
  });

  it('chế độ chỉ xem: bấm nhãn chỉ chọn block, không mở ô nhập', async () => {
    await render([block('a', 0)], true);
    await act(async () => labels()[0]?.click());
    expect(host.querySelector('input')).toBeNull();
    expect(onActiveBlock).toHaveBeenCalledWith('a');
    expect(onChangeBlock).not.toHaveBeenCalled();
  });

  it('nút lên, xuống, xoá vẫn hoạt động như cũ', async () => {
    await render([block('a', 0)]);
    await act(async () => (host.querySelector(`[${PREVIEW_ATTR.DELETE}]`) as HTMLElement).click());
    expect(onDeleteBlock).toHaveBeenCalledWith('a');
    expect(host.querySelector('input')).toBeNull();
  });
});
