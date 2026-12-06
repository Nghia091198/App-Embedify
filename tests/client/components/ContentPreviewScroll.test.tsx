// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type BlockScrollRequest, ContentPreview } from '@/client/components/editor/ContentPreview';
import { PREVIEW_ATTR } from '@/client/lib/previewContentHtml';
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

const scrolled: string[] = [];

function trackScrolling() {
  scrolled.length = 0;
  Element.prototype.scrollIntoView = vi.fn(function scrollIntoView(this: Element) {
    scrolled.push(this.getAttribute(PREVIEW_ATTR.BLOCK_ID) ?? '');
  });
}

async function mount(scrollRequest: BlockScrollRequest | null, blocks: WidgetBlockRow[]) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  const render = (request: BlockScrollRequest | null, list: WidgetBlockRow[]) =>
    act(async () =>
      root.render(
        <ContentPreview
          bodyHtml="<p>Một</p><p>Hai</p>"
          blocks={list}
          previewFlags={FLAGS}
          activeBlockId={list.at(-1)?.id ?? null}
          scrollRequest={request}
          onActiveBlock={vi.fn()}
          positionOptions={[]}
          onChangeBlock={vi.fn()}
          onDeleteBlock={vi.fn()}
          previewAppearance={null}
        />,
      ),
    );
  await render(scrollRequest, blocks);
  return { render, unmount: () => act(async () => root.unmount()) };
}

describe('xem trước tự cuộn tới block mới thêm', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('không có yêu cầu cuộn thì không cuộn', async () => {
    trackScrolling();
    const view = await mount(null, [block('a', 0)]);
    expect(scrolled).toEqual([]);
    await view.unmount();
  });

  it('có yêu cầu cuộn thì cuộn tới đúng block, kể cả block vừa được thêm cùng lượt hiển thị', async () => {
    trackScrolling();
    const view = await mount(null, [block('a', 0)]);
    await view.render({ blockId: 'b', stamp: 1 }, [block('a', 0), block('b', 1)]);
    expect(scrolled).toEqual(['b']);
    await view.unmount();
  });

  it('mỗi lần thêm block mới cuộn một lần; đổi block đang chọn không cuộn lại', async () => {
    trackScrolling();
    const view = await mount(null, [block('a', 0)]);
    await view.render({ blockId: 'b', stamp: 1 }, [block('a', 0), block('b', 1)]);
    await view.render({ blockId: 'b', stamp: 1 }, [block('a', 0), block('b', 1), block('c', 2)]);
    expect(scrolled).toEqual(['b']);
    await view.render({ blockId: 'c', stamp: 2 }, [block('a', 0), block('b', 1), block('c', 2)]);
    expect(scrolled).toEqual(['b', 'c']);
    await view.unmount();
  });

  it('block không tồn tại trong xem trước thì không lỗi', async () => {
    trackScrolling();
    const view = await mount({ blockId: 'khong-co', stamp: 1 }, [block('a', 0)]);
    expect(scrolled).toEqual([]);
    await view.unmount();
  });
});
