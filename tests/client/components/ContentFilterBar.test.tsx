// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { ContentFilterBar } from '@/client/components/content/ContentFilterBar';
import type { FilterCounts } from '@/client/lib/contentCounts';
import type { ContentBlockStatus } from '@/shared/constants/contentStatus';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface Props {
  search: string;
  status: ContentBlockStatus | undefined;
  counts: FilterCounts | null;
}

async function mount(props: Props) {
  const onSearchChange = vi.fn();
  const onStatusChange = vi.fn();
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  await act(async () =>
    root.render(<ContentFilterBar {...props} onSearchChange={onSearchChange} onStatusChange={onStatusChange} />),
  );
  return { el, root, onSearchChange, onStatusChange };
}

const COUNTS: FilterCounts = { all: 46, configured: 12, empty: 34 };
const buttons = (el: HTMLElement) => [...el.querySelectorAll('[role="group"] button')] as HTMLButtonElement[];

describe('ContentFilterBar', () => {
  it('hiện số lượng trên từng nút lọc và đánh dấu nút đang chọn', async () => {
    const { el, root } = await mount({ search: '', status: 'empty', counts: COUNTS });
    expect(buttons(el).map((b) => b.textContent)).toEqual(['Tất cả46', 'Đã có block12', 'Chưa có block34']);
    expect(buttons(el).map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true']);
    await act(async () => root.unmount());
  });

  it('chưa có số liệu thì chỉ hiện nhãn', async () => {
    const { el, root } = await mount({ search: '', status: undefined, counts: null });
    expect(buttons(el).map((b) => b.textContent)).toEqual(['Tất cả', 'Đã có block', 'Chưa có block']);
    await act(async () => root.unmount());
  });

  it('không biết tổng thì ẩn số ở Tất cả và Chưa có block, giữ số Đã có block', async () => {
    const { el, root } = await mount({ search: '', status: undefined, counts: { all: null, configured: 4, empty: null } });
    expect(buttons(el).map((b) => b.textContent)).toEqual(['Tất cả', 'Đã có block4', 'Chưa có block']);
    await act(async () => root.unmount());
  });

  it('bấm nút lọc gọi onStatusChange với giá trị tương ứng', async () => {
    const { el, root, onStatusChange } = await mount({ search: '', status: undefined, counts: COUNTS });
    await act(async () => buttons(el)[1]?.click());
    await act(async () => buttons(el)[2]?.click());
    await act(async () => buttons(el)[0]?.click());
    expect(onStatusChange.mock.calls.map((call) => call[0])).toEqual(['configured', 'empty', undefined]);
    await act(async () => root.unmount());
  });

  it('nút xoá chỉ hiện khi có từ khoá và xoá về rỗng', async () => {
    const empty = await mount({ search: '', status: undefined, counts: COUNTS });
    expect(empty.el.querySelector('[aria-label="Xoá từ khoá"]')).toBeNull();
    await act(async () => empty.root.unmount());

    const typed = await mount({ search: 'yếm', status: undefined, counts: COUNTS });
    const clear = typed.el.querySelector('[aria-label="Xoá từ khoá"]') as HTMLButtonElement;
    await act(async () => clear.click());
    expect(typed.onSearchChange).toHaveBeenCalledWith('');
    await act(async () => typed.root.unmount());
  });
});
