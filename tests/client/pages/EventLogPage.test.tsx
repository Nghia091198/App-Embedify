// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventLogPage } from '@/client/pages/EventLogPage';
import { TrackEventType, TrackMethod, TrackSource } from '@/shared/constants/tracking';
import type { TrackingEventItem, TrackingEventLogResponse } from '@/shared/types/trackingReport';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { useTrackingEventLog } = vi.hoisted(() => ({ useTrackingEventLog: vi.fn() }));
vi.mock('@/client/hooks/useTrackingEventLog', () => ({ useTrackingEventLog }));

const TZ = 'Asia/Ho_Chi_Minh';

function eventItem(overrides: Partial<TrackingEventItem> = {}): TrackingEventItem {
  return {
    event_id: 'EventIdAAAAAAAAAAAAAAAA',
    type: TrackEventType.AtcDirect,
    occurred_at: '2026-12-05T04:48:12.000Z',
    clicked_at: null,
    source: TrackSource.Block,
    method: TrackMethod.Direct,
    quantity: 1,
    block_index: 1,
    content_type: 'article',
    content_id: '5',
    content_title: 'Top 5 áo khoác dạ mùa đông',
    content_blog_id: '9',
    product_id: '11',
    product_title: 'Áo khoác dạ dáng dài',
    variant_title: 'Size M',
    ...overrides,
  };
}

const CONTENTS = [
  { content_type: 'article', content_id: '5', title: 'Top 5 áo khoác dạ mùa đông' },
  { content_type: 'page', content_id: '7', title: 'Bảng size' },
] as const;

function logData(overrides: Partial<TrackingEventLogResponse> = {}): TrackingEventLogResponse {
  return {
    tracking_enabled: true,
    range: '7d',
    time_zone: TZ,
    from: '2026-11-28T17:00:00.000Z',
    to: '2026-12-05T05:00:00.000Z',
    page: 1,
    page_size: 20,
    total: 128,
    counts: { clicks: 86, atc_direct: 15, atc_assisted: 8 },
    items: [
      eventItem(),
      eventItem({
        event_id: 'EventIdBBBBBBBBBBBBBBBB',
        type: TrackEventType.AtcAssisted,
        method: TrackMethod.CartEvent,
        clicked_at: '2026-12-05T04:38:20.000Z',
        content_type: 'page',
        content_id: '7',
        content_blog_id: null,
        block_index: 0,
      }),
    ],
    contents: CONTENTS as unknown as TrackingEventLogResponse['contents'],
    ...overrides,
  };
}

const ready = (data: TrackingEventLogResponse) => ({ log: { phase: 'ready', refreshing: false, data }, reload: vi.fn() });

let host: HTMLElement;
let root: Root;
let search = '';

function Probe() {
  search = useLocation().search;
  return null;
}

beforeEach(() => {
  useTrackingEventLog.mockReset();
  useTrackingEventLog.mockReturnValue(ready(logData()));
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
});

async function renderAt(url: string) {
  await act(async () =>
    root.render(
      <MemoryRouter key={url} initialEntries={[url]}>
        <EventLogPage />
        <Probe />
      </MemoryRouter>,
    ),
  );
}

function buttonByText(text: string): HTMLButtonElement {
  const found = [...host.querySelectorAll('button')].find((button) => button.textContent?.trim().endsWith(text));
  if (!found) throw new Error(`Không thấy nút ${text}`);
  return found;
}

function pressed(groupLabel: string): string[] {
  const group = host.querySelector(`[aria-label="${groupLabel}"]`);
  return [...(group?.querySelectorAll('button[aria-pressed="true"]') ?? [])].map((button) => button.textContent ?? '');
}

describe('EventLogPage: tham số từ URL', () => {
  it('mặc định 7 ngày, Tất cả, trang 1', async () => {
    await renderAt('/dashboard/events');
    expect(useTrackingEventLog).toHaveBeenLastCalledWith({ range: '7d', kind: 'all', content: '', q: '', page: 1 });
    expect(pressed('Khoảng thời gian báo cáo')).toEqual(['7 ngày']);
    expect(pressed('Loại sự kiện')).toEqual(['Tất cả']);
  });

  it('nhãn Nội dung của ô chọn chỉ hiện một lần', async () => {
    await renderAt('/dashboard/events');
    const filters = host.querySelector('section[aria-label="Bộ lọc sự kiện"]');
    expect(filters?.textContent?.match(/Nội dung/g)).toHaveLength(1);
  });

  it('đọc đủ tham số; giá trị sai về mặc định', async () => {
    await renderAt('/dashboard/events?range=30d&kind=cart&content=article:5&q=%C3%A1o&page=3');
    expect(useTrackingEventLog).toHaveBeenLastCalledWith({ range: '30d', kind: 'cart', content: 'article:5', q: 'áo', page: 3 });
    expect(pressed('Khoảng thời gian báo cáo')).toEqual(['30 ngày']);
    expect(pressed('Loại sự kiện')).toEqual(['Thêm giỏ']);
    expect((host.querySelector('input[type="search"]') as HTMLInputElement).value).toBe('áo');
    await renderAt('/dashboard/events?range=zz&kind=zz&page=0&content=blog:1');
    expect(useTrackingEventLog).toHaveBeenLastCalledWith({ range: '7d', kind: 'all', content: '', q: '', page: 1 });
  });
});

describe('EventLogPage: nội dung trang', () => {
  it('ba ô số liệu, bảng sự kiện và phân trang', async () => {
    await renderAt('/dashboard/events');
    const text = host.textContent ?? '';
    expect(text).toContain('Sự kiện chi tiết');
    expect(text).toContain('128');
    expect(text).toContain('sự kiện khớp bộ lọc');
    expect(text).toContain('86');
    expect(text).toContain('lượt bấm xem');
    expect(text).toContain('23');
    expect(text).toContain('15 trực tiếp · 8 sau khi bấm');
    const rows = host.querySelectorAll('section[aria-label="Danh sách sự kiện"] tbody tr');
    expect(rows).toHaveLength(2);
    expect(rows[0]?.textContent).toContain('Thêm giỏ · trực tiếp');
    expect(rows[0]?.textContent).toContain('Size M · x1');
    expect(rows[1]?.textContent).toContain('Bấm lúc 11:38:20');
    expect(host.querySelector('nav[aria-label="Phân trang"]')?.textContent).toContain('1 – 2 / 128 sự kiện');
  });

  it('tên sản phẩm và nội dung dẫn tới block, giữ tham số Haravan; bài viết thiếu blog_id thì không link', async () => {
    useTrackingEventLog.mockReturnValue(
      ready(
        logData({
          items: [
            eventItem(),
            eventItem({ event_id: 'EventIdBBBBBBBBBBBBBBBB', content_type: 'page', content_id: '7', content_blog_id: null, block_index: 0 }),
            eventItem({ event_id: 'EventIdCCCCCCCCCCCCCCCC', content_blog_id: null }),
          ],
        }),
      ),
    );
    await renderAt('/dashboard/events?orgid=123&block=9');
    const rows = [...host.querySelectorAll('section[aria-label="Danh sách sự kiện"] tbody tr')];
    const hrefs = (row: Element | undefined) => [...(row?.querySelectorAll('a') ?? [])].map((link) => link.getAttribute('href'));
    expect(hrefs(rows[0])).toEqual(['/content/articles/9/5?orgid=123&block=2', '/content/articles/9/5?orgid=123&block=2']);
    expect(hrefs(rows[1])).toEqual(['/content/pages/7?orgid=123&block=1', '/content/pages/7?orgid=123&block=1']);
    expect(hrefs(rows[2])).toEqual([]);
  });

  it('nút Xuất CSV là link tải về mang bộ lọc nhưng không mang trang', async () => {
    await renderAt('/dashboard/events?range=30d&kind=cart&page=2');
    const link = [...host.querySelectorAll('a')].find((anchor) => anchor.textContent?.includes('Xuất CSV'));
    expect(link?.hasAttribute('download')).toBe(true);
    const query = new URL(link?.getAttribute('href') ?? '', 'https://app.test').searchParams;
    expect(Object.fromEntries(query)).toEqual({ range: '30d', kind: 'cart', format: 'csv' });
  });

  it('không có sự kiện nào thì nút Xuất CSV bị khoá', async () => {
    useTrackingEventLog.mockReturnValue(ready(logData({ total: 0, items: [], counts: { clicks: 0, atc_direct: 0, atc_assisted: 0 } })));
    await renderAt('/dashboard/events');
    const exportButton = buttonByText('Xuất CSV');
    expect(exportButton.disabled).toBe(true);
    expect([...host.querySelectorAll('a')].some((anchor) => anchor.textContent?.includes('Xuất CSV'))).toBe(false);
  });
});

describe('EventLogPage: đổi bộ lọc và trang ghi lên URL', () => {
  it('đổi khoảng thời gian: ghi range, bỏ page, giữ tham số khác', async () => {
    await renderAt('/dashboard/events?orgid=123&page=3&kind=cart');
    await act(async () => buttonByText('30 ngày').click());
    expect(search).toContain('orgid=123');
    expect(search).toContain('kind=cart');
    expect(search).toContain('range=30d');
    expect(search).not.toContain('page=');
    expect(useTrackingEventLog).toHaveBeenLastCalledWith(expect.objectContaining({ range: '30d', page: 1 }));
  });

  it('chọn loại sự kiện; chọn Tất cả thì bỏ tham số', async () => {
    await renderAt('/dashboard/events');
    await act(async () => buttonByText('Bấm xem').click());
    expect(search).toBe('?kind=click');
    await act(async () => buttonByText('Tất cả').click());
    expect(search).toBe('');
  });

  it('bấm trang 2 ghi page=2 và giữ bộ lọc; về trang 1 thì bỏ tham số', async () => {
    useTrackingEventLog.mockImplementation((params: { page: number }) => ready(logData({ page: params.page })));
    await renderAt('/dashboard/events?kind=cart');
    await act(async () => (host.querySelector('button[aria-label="Trang 2"]') as HTMLButtonElement).click());
    expect(search).toBe('?kind=cart&page=2');
    expect(useTrackingEventLog).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'cart', page: 2 }));
    await act(async () => (host.querySelector('button[aria-label="Trang trước"]') as HTMLButtonElement).click());
    expect(search).toBe('?kind=cart');
  });

  it('trang đầu khoá nút Trang trước; trang cuối khoá nút Trang sau', async () => {
    await renderAt('/dashboard/events');
    expect((host.querySelector('button[aria-label="Trang trước"]') as HTMLButtonElement).disabled).toBe(true);
    useTrackingEventLog.mockReturnValue(ready(logData({ page: 7, total: 128 })));
    await renderAt('/dashboard/events?page=7');
    expect((host.querySelector('button[aria-label="Trang sau"]') as HTMLButtonElement).disabled).toBe(true);
    expect(host.querySelector('button[aria-current="page"]')?.textContent).toBe('7');
  });

  it('gõ tên sản phẩm: chờ 400 ms rồi mới ghi q lên URL và về trang 1', async () => {
    vi.useFakeTimers();
    await renderAt('/dashboard/events?page=2');
    const input = host.querySelector('input[type="search"]') as HTMLInputElement;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    await act(async () => {
      setValue?.call(input, 'áo khoác');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(search).toBe('?page=2');
    await act(async () => {
      vi.advanceTimersByTime(399);
    });
    expect(search).toBe('?page=2');
    await act(async () => {
      vi.advanceTimersByTime(2);
    });
    expect(search).toContain('q=%C3%A1o+kho%C3%A1c');
    expect(search).not.toContain('page=');
    expect(useTrackingEventLog).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'áo khoác', page: 1 }));
  });

  it('chọn nội dung trong danh sách ghi content lên URL', async () => {
    await renderAt('/dashboard/events');
    const trigger = [...host.querySelectorAll('button')].find((button) => button.textContent?.includes('Tất cả nội dung'));
    await act(async () => trigger?.click());
    const option = [...document.body.querySelectorAll('[role="option"]')].find((element) => element.textContent?.includes('Bảng size'));
    expect(option).toBeTruthy();
    await act(async () => (option as HTMLElement).click());
    expect(search).toBe('?content=page%3A7');
  });
});

describe('EventLogPage: trạng thái', () => {
  it('đang tải: khung xương; bộ lọc vẫn hiện', async () => {
    useTrackingEventLog.mockReturnValue({ log: { phase: 'loading' }, reload: vi.fn() });
    await renderAt('/dashboard/events');
    expect(host.querySelector('[aria-label="Đang tải sự kiện"]')).not.toBeNull();
    expect(host.querySelector('section[aria-label="Bộ lọc sự kiện"]')).not.toBeNull();
  });

  it('lỗi: hiện mã yêu cầu, nút Thử lại gọi tải lại', async () => {
    const reload = vi.fn();
    useTrackingEventLog.mockReturnValue({ log: { phase: 'error', requestId: 'req-31' }, reload });
    await renderAt('/dashboard/events');
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('req-31');
    await act(async () => buttonByText('Thử lại').click());
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('tracking tắt: báo chưa bật, không hiện số liệu', async () => {
    useTrackingEventLog.mockReturnValue(ready(logData({ tracking_enabled: false, total: 0, items: [], contents: [] })));
    await renderAt('/dashboard/events');
    expect(host.textContent).toContain('chưa được bật');
    expect(host.textContent).not.toContain('sự kiện khớp bộ lọc');
  });

  it('chưa có sự kiện nào và không lọc: gợi ý Gắn block', async () => {
    useTrackingEventLog.mockReturnValue(ready(logData({ total: 0, items: [], counts: { clicks: 0, atc_direct: 0, atc_assisted: 0 } })));
    await renderAt('/dashboard/events');
    expect(host.textContent).toContain('Chưa có sự kiện nào trong khoảng thời gian này.');
    expect(buttonByText('Gắn block')).toBeTruthy();
  });

  it('có lọc mà không khớp: báo không khớp, nút Xoá bộ lọc đưa về mặc định (giữ khoảng thời gian)', async () => {
    useTrackingEventLog.mockReturnValue(ready(logData({ total: 0, items: [], counts: { clicks: 0, atc_direct: 0, atc_assisted: 0 } })));
    await renderAt('/dashboard/events?range=30d&kind=cart&content=article:5&q=xyz');
    expect(host.textContent).toContain('Không có sự kiện nào khớp bộ lọc.');
    await act(async () => buttonByText('Xoá bộ lọc').click());
    expect(search).toBe('?range=30d');
    expect((host.querySelector('input[type="search"]') as HTMLInputElement).value).toBe('');
  });

  it('trang vượt quá số trang: báo và có nút về trang đầu', async () => {
    useTrackingEventLog.mockReturnValue(ready(logData({ page: 9, items: [], total: 128 })));
    await renderAt('/dashboard/events?page=9');
    expect(host.textContent).toContain('Trang này không có sự kiện nào.');
    await act(async () => buttonByText('Về trang đầu').click());
    expect(search).toBe('');
  });
});
