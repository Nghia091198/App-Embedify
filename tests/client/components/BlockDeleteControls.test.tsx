// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { BlockList } from '@/client/components/editor/BlockList';
import { ContentPreview } from '@/client/components/editor/ContentPreview';
import { buildContentPreviewHtml, PREVIEW_ATTR } from '@/client/lib/previewContentHtml';
import type { PreviewStorefrontFlags } from '@/client/lib/previewContentHtml';
import type { WidgetBlockRow } from '@/shared/types/widget';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function block(id: string, index: number): WidgetBlockRow {
  return {
    id,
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

describe('Nút xoá block ở danh sách block', () => {
  async function mountList() {
    const onDeleteBlock = vi.fn();
    const onSelectBlock = vi.fn();
    const el = document.createElement('div');
    document.body.appendChild(el);
    const root = createRoot(el);
    await act(async () =>
      root.render(
        <BlockList
          blocks={[block('a', 0), block('b', 1)]}
          activeBlockId="b"
          maxBlocks={5}
          saving={false}
          canSave={false}
          addBlockGate={null}
          haravanHasStaleWidget={false}
          onSelectBlock={onSelectBlock}
          onDeleteBlock={onDeleteBlock}
          onAddBlock={vi.fn()}
          onSaveBeforeAdd={vi.fn()}
          onReviewBeforeAdd={vi.fn()}
          onCleanStaleWidget={vi.fn()}
        />,
      ),
    );
    return { el, root, onDeleteBlock, onSelectBlock };
  }

  it('mỗi thẻ có nút xoá riêng, bấm đúng block và không chọn block', async () => {
    const { el, root, onDeleteBlock, onSelectBlock } = await mountList();
    expect(el.querySelector('[aria-label="Xoá Block 1"]')).not.toBeNull();
    expect(el.querySelector('[aria-label="Xoá Block 2"]')).not.toBeNull();
    await act(async () => (el.querySelector('[aria-label="Xoá Block 2"]') as HTMLButtonElement).click());
    expect(onDeleteBlock).toHaveBeenCalledWith('b');
    expect(onSelectBlock).not.toHaveBeenCalled();
    await act(async () => root.unmount());
  });

  it('nút xoá không nằm trong nút chọn block (không lồng nút)', async () => {
    const { el, root } = await mountList();
    const remove = el.querySelector('[aria-label="Xoá Block 1"]') as HTMLElement;
    expect(remove.parentElement?.closest('button')).toBeNull();
    await act(async () => root.unmount());
  });
});

describe('Nút xoá block trong xem trước', () => {
  it('thanh tiêu đề block có nút xoá cạnh nút lên xuống', () => {
    const html = buildContentPreviewHtml('<p>Một</p><p>Hai</p>', [block('a', 0)], FLAGS, { activeBlockId: 'a', blockOrdinals: { a: 1 } });
    const host = document.createElement('div');
    host.innerHTML = html;
    const wrapper = host.querySelector(`[${PREVIEW_ATTR.BLOCK_ID}="a"]`) as HTMLElement;
    const del = wrapper.querySelector(`[${PREVIEW_ATTR.DELETE}]`) as HTMLButtonElement;
    expect(del.getAttribute('aria-label')).toBe('Xoá block');
    expect(del.querySelector('.material-symbols-rounded')?.textContent).toBe('delete');
    const buttons = [...wrapper.querySelectorAll(`.wg-admin-block-chrome button:not([${PREVIEW_ATTR.TITLE_SAVE}])`)];
    expect(buttons.at(-1)).toBe(del);
    expect(buttons).toHaveLength(3);
  });

  it('bấm nút xoá gọi onDeleteBlock với đúng block, không chọn block', async () => {
    const onDeleteBlock = vi.fn();
    const onActiveBlock = vi.fn();
    const el = document.createElement('div');
    document.body.appendChild(el);
    const root = createRoot(el);
    await act(async () =>
      root.render(
        <ContentPreview
          bodyHtml="<p>Một</p>"
          blocks={[block('a', 0), block('b', 1)]}
          previewFlags={FLAGS}
          activeBlockId="a"
          onActiveBlock={onActiveBlock}
          positionOptions={[]}
          onChangeBlock={vi.fn()}
          onDeleteBlock={onDeleteBlock}
          previewAppearance={null}
        />,
      ),
    );
    const second = el.querySelector(`[${PREVIEW_ATTR.BLOCK_ID}="b"] [${PREVIEW_ATTR.DELETE}]`) as HTMLButtonElement;
    await act(async () => second.click());
    expect(onDeleteBlock).toHaveBeenCalledTimes(1);
    expect(onDeleteBlock).toHaveBeenCalledWith('b');
    expect(onActiveBlock).not.toHaveBeenCalled();
    await act(async () => root.unmount());
  });
});
