// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

const { listContentsByType, getContentCounts, listHistory } = vi.hoisted(() => ({
  listContentsByType: vi.fn(),
  getContentCounts: vi.fn(),
  listHistory: vi.fn(),
}));
vi.mock('@/client/services/contentsService', () => ({ listContentsByType, getContentCounts }));
vi.mock('@/client/services/historyService', () => ({ listHistory }));
vi.mock('@/client/hooks/useCarriedNavigation', () => ({ useCarriedNavigation: () => ({ go: vi.fn() }) }));

import { ContentListPage } from '@/client/pages/ContentListPage';
import { HistoryPage } from '@/client/pages/HistoryPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 5)); });
function Probe() {
  const { search } = useLocation();
  return <output data-testid="s">{search}</output>;
}

describe('Danh sách nội dung và Lịch sử', () => {
  it('danh sách: tab có số lượng, đổi số dòng cập nhật URL + lưu, gọi API với page_size', async () => {
    localStorage.clear();
    listContentsByType.mockResolvedValue({
      ok: true,
      data: { items: [{ id: '1', title: 'Bài 1', handle: 'b', block_count: 0, product_count: 0, out_of_stock_count: 0 }], page: 1, page_size: 20, has_more: true, truncated: false, scanned: 1 },
    });
    getContentCounts.mockResolvedValue({
      ok: true,
      data: {
        article: { total: 23, configured: 7 },
        page: { total: 9, configured: 3 },
        product: { total: 46, configured: 12 },
      },
    });
    const el = document.createElement('div');
    document.body.appendChild(el);
    const root = createRoot(el);
    await act(async () =>
      root.render(
        <MemoryRouter initialEntries={['/content/articles']}>
          <ContentListPage contentType="article" />
          <Probe />
        </MemoryRouter>,
      ),
    );
    await flush();
    const nav = el.querySelector('nav[aria-label="Loại nội dung"]') as HTMLElement;
    expect(nav.textContent).toContain('Bài viết');
    expect(nav.textContent).toContain('23');
    expect(nav.textContent).toContain('46');
    const group = el.querySelector('[role="group"][aria-label="Lọc theo trạng thái block"]') as HTMLElement;
    expect(group.textContent).toContain('Tất cả23');
    expect(group.textContent).toContain('Đã có block7');
    expect(group.textContent).toContain('Chưa có block16');
    expect(el.querySelector('nav[aria-label="Phân trang"]')?.textContent).toContain('Hiện 1–1');

    const trigger = el.querySelector('nav[aria-label="Phân trang"] button[aria-haspopup="listbox"]') as HTMLButtonElement;
    await act(async () => trigger.click());
    const option = [...document.querySelectorAll('[role="option"]')].find((o) => o.textContent?.startsWith('50')) as HTMLElement;
    await act(async () => option.click());
    await flush();
    expect(el.querySelector('[data-testid="s"]')?.textContent).toBe('?size=50');
    expect(listContentsByType.mock.calls.at(-1)?.[0].query.pageSize).toBe(50);
    expect(localStorage.getItem('embedify.contentList.pageSize')).toBe('50');
    await act(async () => root.unmount());
  });

  it('lịch sử: ngày có ghi chú đầy đủ, mở nội dung hiện dòng thay đổi', async () => {
    listHistory.mockResolvedValue({
      ok: true,
      data: {
        items: [
          {
            id: 'h1', content_type: 'article', content_id: '5', content_blog_id: '9', content_title: 'Bài X', action: 'updated',
            block_index: 0, block_label: 'B', actor: { key: 'sub:1', name: null, email: 'an.nguyen@tyt.vn' },
            product_changes: [{ type: 'product_added', product_id: '1', product_title: 'Son A' }], setting_changes: [],
            created_at: new Date().toISOString(),
          },
        ],
        next_cursor: null,
        actors: [],
      },
    });
    const el = document.createElement('div');
    document.body.appendChild(el);
    const root = createRoot(el);
    await act(async () => root.render(<MemoryRouter initialEntries={['/history']}><HistoryPage /></MemoryRouter>));
    await flush();
    expect(el.textContent).toContain('Hôm nay');
    expect(el.textContent).toMatch(/(Thứ|Chủ nhật)[^,]*, \d{2}\/\d{2}\/\d{4}/);
    await act(async () => (el.querySelector('button[aria-controls^="history-body"]') as HTMLButtonElement).click());
    expect(el.textContent).toContain('Thêm sản phẩm vào Block 1');
    expect(el.textContent).toContain('+ Son A');
    expect(el.textContent).toContain('AN');
    await act(async () => root.unmount());
  });
});
