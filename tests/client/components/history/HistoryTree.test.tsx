// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HistoryTree } from '@/client/components/history/HistoryTree';
import type { HistoryDayGroup } from '@/client/lib/historyTree';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DAYS: HistoryDayGroup[] = [
  {
    key: 'd1',
    label: 'Hôm nay',
    dateText: '08/12',
    changeCount: 2,
    contents: [
      {
        key: 'c1',
        contentType: 'article',
        contentId: '1',
        blogId: 'b',
        title: 'Bài 1',
        canOpen: true,
        actors: [
          { label: 'Nguyễn An', email: 'an@shop.vn' },
          { label: 'Không rõ người sửa', email: null },
        ],
        rows: [{ id: 'r1', kind: 'edit', text: 'Sửa block 1', chips: [], time: '10:30', actorLabel: 'Nguyễn An', actorEmail: 'an@shop.vn' }],
      },
    ],
  },
] as unknown as HistoryDayGroup[];

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

async function mount(open: boolean) {
  await act(async () => root.render(<HistoryTree days={DAYS} isOpen={() => open} onToggle={vi.fn()} onOpenContent={vi.fn()} />));
}

describe('HistoryTree — người thao tác', () => {
  const hover = async (name: Element | null | undefined) => {
    await act(async () => name?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
  };
  const tooltip = () => document.body.querySelector('[data-actor-tooltip]');

  it('thẻ nội dung hiện tên người thao tác ngay cả khi đang thu gọn; hover tên hiện gmail nổi trên trang', async () => {
    await mount(false);
    const actors = host.querySelector('[data-history-actors]');
    expect(actors?.textContent).toContain('Thao tác bởi');
    expect(actors?.textContent).toContain('Nguyễn An');
    expect(tooltip()).toBeNull();
    const name = actors?.querySelector('[data-actor-email="an@shop.vn"]');
    await hover(name);
    expect(tooltip()?.textContent).toContain('an@shop.vn');
    expect(host.contains(tooltip())).toBe(false);
    await act(async () => name?.dispatchEvent(new MouseEvent('mouseout', { bubbles: true })));
    expect(tooltip()).toBeNull();
  });

  it('lần thao tác không ghi được email: hover báo chưa ghi nhận email', async () => {
    await mount(false);
    const unknown = [...host.querySelectorAll('[data-history-actors] span')].find((el) => el.textContent === 'Không rõ người sửa');
    await hover(unknown);
    expect(tooltip()?.textContent).toContain('Chưa ghi nhận email cho thao tác này');
  });

  it('từng dòng thay đổi cũng hiện tên, hover ra gmail', async () => {
    await mount(true);
    const row = host.querySelector('ul[id^="history-body-"] li');
    expect(row?.textContent).toContain('Nguyễn An');
    await hover(row?.querySelector('[data-actor-email]'));
    expect(tooltip()?.textContent).toContain('an@shop.vn');
  });
});
