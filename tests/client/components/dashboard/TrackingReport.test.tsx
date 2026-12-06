// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, type To } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TrackingRangeTabs } from '@/client/components/dashboard/tracking/TrackingRangeTabs';
import { TrackingReport } from '@/client/components/dashboard/tracking/TrackingReport';
import { TrackingPhase, type TrackingSlice } from '@/client/hooks/useTrackingReport';
import { TrackEventType, TrackMethod, TrackSource } from '@/shared/constants/tracking';
import { TrackingBucket, TrackingEventFilter, TrackingRange } from '@/shared/constants/trackingReport';
import type { TrackingEventItem, TrackingEventsResponse, TrackingSummaryResponse } from '@/shared/types/trackingReport';
import type { DashboardStats } from '@/shared/types/widget';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const TZ = 'Asia/Ho_Chi_Minh';

const STATS: DashboardStats = {
  contents_with_blocks: { article: 11, page: 3, product: 0 },
  block_count: 20,
  product_count: 60,
  out_of_stock_count: 0,
};

function summary(overrides: Partial<TrackingSummaryResponse> = {}): TrackingSummaryResponse {
  return {
    tracking_enabled: true,
    range: TrackingRange.Week,
    bucket: TrackingBucket.Day,
    time_zone: TZ,
    from: '2026-11-28T17:00:00.000Z',
    to: '2026-12-05T05:00:00.000Z',
    totals: { clicks: 86, atc_direct: 15, atc_assisted: 8 },
    previous: { clicks: 77, atc_direct: 10, atc_assisted: 0 },
    buckets: [
      { key: '2026-12-04T00:00:00', clicks: 5, atc_direct: 2, atc_assisted: 1 },
      { key: '2026-12-05T00:00:00', clicks: 3, atc_direct: 1, atc_assisted: 0 },
    ],
    top_products: [{ product_id: '11', title: 'Áo khoác dạ dáng dài', image: 'https://img.test/11.jpg', clicks: 21, atc: 7 }],
    top_contents: [{ content_type: 'article', content_id: '5', title: 'Top 5 áo khoác dạ mùa đông', clicks: 34, atc: 11 }],
    ...overrides,
  };
}

function eventItem(overrides: Partial<TrackingEventItem> = {}): TrackingEventItem {
  return {
    event_id: 'EventIdAAAAAAAAAAAAAAAA',
    type: TrackEventType.AtcDirect,
    occurred_at: '2026-12-05T04:48:12.000Z',
    clicked_at: null,
    source: TrackSource.Block,
    method: TrackMethod.Direct,
    quantity: 1,
    block_index: 0,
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

const ready = <T,>(data: T): TrackingSlice<T> => ({ phase: TrackingPhase.Ready, data, refreshing: false });
const eventsOf = (items: TrackingEventItem[]): TrackingSlice<TrackingEventsResponse> =>
  ready({ tracking_enabled: true, time_zone: TZ, items, next_cursor: null });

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

interface RenderOptions {
  summary?: TrackingSlice<TrackingSummaryResponse>;
  events?: TrackingSlice<TrackingEventsResponse>;
  filter?: TrackingEventFilter;
  contentStats?: DashboardStats | null;
  onFilterChange?: (filter: TrackingEventFilter) => void;
  onRetry?: () => void;
  onAddBlock?: () => void;
  blockTarget?: (item: TrackingEventItem) => To | null;
  allEventsTarget?: To;
}

async function render(options: RenderOptions = {}) {
  await act(async () =>
    root.render(
      <MemoryRouter>
      <TrackingReport
        summary={options.summary ?? ready(summary())}
        events={options.events ?? eventsOf([eventItem()])}
        filter={options.filter ?? TrackingEventFilter.All}
        onFilterChange={options.onFilterChange ?? vi.fn()}
        contentStats={options.contentStats === undefined ? STATS : options.contentStats}
        onRetry={options.onRetry ?? vi.fn()}
        onAddBlock={options.onAddBlock ?? vi.fn()}
        blockTarget={options.blockTarget ?? (() => null)}
        allEventsTarget={options.allEventsTarget ?? { pathname: '/dashboard/events', search: '?range=30d' }}
      />
      </MemoryRouter>,
    ),
  );
}

function cardText(label: string): string {
  const card = [...host.querySelectorAll('div.rounded-xl')].find((element) => element.textContent?.includes(label));
  return card?.textContent ?? '';
}

describe('TrackingReport: bốn thẻ số liệu', () => {
  it('lượt bấm, thêm giỏ (trực tiếp + sau khi bấm), tỷ lệ, nội dung có block', async () => {
    await render();
    expect(cardText('Lượt bấm sản phẩm')).toContain('86');
    expect(cardText('Thêm vào giỏ')).toContain('23');
    expect(cardText('Thêm vào giỏ')).toContain('15 trực tiếp · 8 sau khi bấm');
    expect(cardText('Tỷ lệ thêm giỏ / bấm')).toContain('26,7%');
    expect(cardText('Nội dung có block')).toContain('14');
    expect(cardText('Nội dung có block')).toContain('11 bài viết · 3 trang');
  });

  it('chênh lệch so với kỳ trước chỉ hiện khi kỳ trước có dữ liệu', async () => {
    await render();
    expect(cardText('Lượt bấm sản phẩm')).toContain('+12%');
    expect(cardText('Thêm vào giỏ')).toContain('+130%');
    const noPrevious = summary({ previous: { clicks: 0, atc_direct: 0, atc_assisted: 0 } });
    await render({ summary: ready(noPrevious) });
    expect(cardText('Lượt bấm sản phẩm')).not.toContain('%');
    expect(cardText('Thêm vào giỏ')).not.toContain('+');
  });

  it('chưa có số liệu dashboard thì thẻ nội dung hiện dấu gạch', async () => {
    await render({ contentStats: null });
    expect(cardText('Nội dung có block')).toContain('–');
  });
});

describe('TrackingReport: biểu đồ', () => {
  it('cột theo ngày có tổng trên đầu cột và nhãn Hôm nay', async () => {
    await render();
    const chart = host.querySelector('section[aria-label="Thêm vào giỏ theo ngày"]');
    expect(chart?.querySelectorAll('li[title]').length).toBe(2);
    expect(chart?.textContent).toContain('Hôm nay');
    expect(chart?.textContent).toContain('04/12');
    expect(chart?.textContent).toContain('Trực tiếp từ block');
    expect(chart?.textContent).toContain('Sau khi bấm từ block');
  });

  it('nhóm theo giờ và theo tuần đổi tiêu đề', async () => {
    await render({ summary: ready(summary({ bucket: TrackingBucket.Hour, buckets: [{ key: '2026-12-05T13:00:00', clicks: 0, atc_direct: 1, atc_assisted: 0 }] })) });
    expect(host.querySelector('section[aria-label="Thêm vào giỏ theo giờ"]')?.textContent).toContain('13h');
    await render({ summary: ready(summary({ bucket: TrackingBucket.Week })) });
    expect(host.querySelector('section[aria-label="Thêm vào giỏ theo tuần"]')).not.toBeNull();
  });
});

describe('TrackingReport: sự kiện gần nhất', () => {
  it('hiện thời gian giờ shop, nhãn, sản phẩm, nội dung, chi tiết', async () => {
    await render();
    const row = host.querySelector('section[aria-label="Sự kiện gần nhất"] tbody tr');
    expect(row?.textContent).toContain('11:48:12');
    expect(row?.textContent).toContain('Hôm nay');
    expect(row?.textContent).toContain('Thêm giỏ · trực tiếp');
    expect(row?.textContent).toContain('Áo khoác dạ dáng dài');
    expect(row?.textContent).toContain('Size M · x1');
    expect(row?.textContent).toContain('Top 5 áo khoác dạ mùa đông');
    expect(row?.textContent).toContain('Block 1 · Bài viết');
    expect(row?.textContent).toContain('Trên thẻ');
  });

  it('chi tiết: Trong xem nhanh, và Bấm lúc HH:mm:ss cho assisted', async () => {
    await render({
      events: eventsOf([
        eventItem({ event_id: 'EventIdBBBBBBBBBBBBBBBB', source: TrackSource.Quickview, type: TrackEventType.ProductClick, quantity: null }),
        eventItem({
          event_id: 'EventIdCCCCCCCCCCCCCCCC:a',
          type: TrackEventType.AtcAssisted,
          method: TrackMethod.CartDiff,
          clicked_at: '2026-12-05T04:38:20.000Z',
        }),
      ]),
    });
    const rows = [...host.querySelectorAll('section[aria-label="Sự kiện gần nhất"] tbody tr')];
    expect(rows[0]?.textContent).toContain('Bấm xem');
    expect(rows[0]?.textContent).toContain('Trong xem nhanh');
    expect(rows[1]?.textContent).toContain('Thêm giỏ · sau khi bấm');
    expect(rows[1]?.textContent).toContain('Bấm lúc 11:38:20');
    expect(host.textContent).not.toMatch(/Mua ngay|Mở tab mới/);
  });

  it('có đích thì tên sản phẩm và tên nội dung là link tới block, giữ nguyên chữ', async () => {
    const blockTarget = (item: TrackingEventItem): To => ({
      pathname: `/content/articles/${item.content_blog_id}/${item.content_id}`,
      search: `?block=${item.block_index + 1}`,
    });
    await render({ blockTarget, events: eventsOf([eventItem({ block_index: 1 })]) });
    const row = host.querySelector('section[aria-label="Sự kiện gần nhất"] tbody tr');
    const links = [...(row?.querySelectorAll('a') ?? [])];
    expect(links).toHaveLength(2);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/content/articles/9/5?block=2',
      '/content/articles/9/5?block=2',
    ]);
    expect(links[0]?.textContent).toContain('Áo khoác dạ dáng dài');
    expect(links[1]?.textContent).toContain('Block 2 · Bài viết');
  });

  it('không có đích (thiếu blog_id) thì không có link', async () => {
    await render({ events: eventsOf([eventItem({ content_blog_id: null })]) });
    expect(host.querySelectorAll('section[aria-label="Sự kiện gần nhất"] tbody a')).toHaveLength(0);
    expect(host.textContent).toContain('Áo khoác dạ dáng dài');
  });

  it('có link Xem tất cả sự kiện tới trang chi tiết, giữ bộ lọc', async () => {
    await render({ allEventsTarget: { pathname: '/dashboard/events', search: '?orgid=1&kind=cart' } });
    const link = [...host.querySelectorAll('a')].find((anchor) => anchor.textContent === 'Xem tất cả sự kiện');
    expect(link?.getAttribute('href')).toBe('/dashboard/events?orgid=1&kind=cart');
  });

  it('tiêu đề cột dùng cỡ chữ text-sm', async () => {
    await render();
    const head = host.querySelector('section[aria-label="Sự kiện gần nhất"] thead tr');
    expect(head?.className).toContain('text-sm');
    expect(head?.className).not.toContain('text-xs');
  });

  it('thiếu tên thì hiện mã', async () => {
    await render({ events: eventsOf([eventItem({ product_title: null, content_title: null, variant_title: null })]) });
    const row = host.querySelector('section[aria-label="Sự kiện gần nhất"] tbody tr');
    expect(row?.textContent).toContain('Sản phẩm #11');
    expect(row?.textContent).toContain('Nội dung #5');
  });

  it('bộ lọc đánh dấu mục đang chọn và báo khi bấm', async () => {
    const onFilterChange = vi.fn();
    await render({ filter: TrackingEventFilter.Cart, onFilterChange });
    const group = host.querySelector('[aria-label="Lọc sự kiện"]');
    const buttons = [...(group?.querySelectorAll('button') ?? [])];
    expect(buttons.map((button) => button.textContent)).toEqual(['Tất cả', 'Thêm giỏ', 'Bấm xem']);
    expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);
    await act(async () => buttons[2]?.click());
    expect(onFilterChange).toHaveBeenCalledWith(TrackingEventFilter.Click);
  });

  it('đang tải, lỗi kèm mã yêu cầu, và rỗng theo bộ lọc', async () => {
    await render({ events: { phase: TrackingPhase.Loading } });
    expect(host.querySelector('[aria-label="Đang tải sự kiện"]')).not.toBeNull();
    const onRetry = vi.fn();
    await render({ events: { phase: TrackingPhase.Error, requestId: 'req-9' }, onRetry });
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('req-9');
    const retry = [...host.querySelectorAll('button')].find((button) => button.textContent === 'Thử lại');
    await act(async () => retry?.click());
    expect(onRetry).toHaveBeenCalledTimes(1);
    await render({ events: eventsOf([]), filter: TrackingEventFilter.Click });
    expect(host.textContent).toContain('Chưa có sự kiện nào trong mục này.');
  });
});

describe('TrackingReport: hai bảng xếp hạng', () => {
  it('sản phẩm có ảnh, lượt bấm, số giỏ; nội dung có hạng, loại, lượt bấm, số giỏ', async () => {
    await render();
    const products = host.querySelector('section[aria-label="Sản phẩm được thêm giỏ nhiều nhất"]');
    expect(products?.textContent).toContain('Áo khoác dạ dáng dài');
    expect(products?.textContent).toContain('21 lượt bấm');
    expect(products?.querySelector('img')?.getAttribute('src')).toBe('https://img.test/11.jpg');
    const contents = host.querySelector('section[aria-label="Nội dung hiệu quả nhất"]');
    expect(contents?.textContent).toContain('Top 5 áo khoác dạ mùa đông');
    expect(contents?.textContent).toContain('Bài viết · 34 lượt bấm');
    expect(contents?.textContent).toContain('11 giỏ');
  });

  it('chưa có lượt thêm giỏ thì báo trống', async () => {
    await render({ summary: ready(summary({ top_products: [], top_contents: [] })) });
    expect(host.textContent?.match(/Chưa có lượt thêm giỏ trong khoảng này\./g)).toHaveLength(2);
  });
});

describe('TrackingReport: trạng thái chung', () => {
  it('đang tải thì hiện khung xương', async () => {
    await render({ summary: { phase: TrackingPhase.Loading } });
    expect(host.querySelector('[aria-label="Đang tải báo cáo"]')).not.toBeNull();
  });

  it('lỗi thì hiện mã yêu cầu và nút Thử lại', async () => {
    const onRetry = vi.fn();
    await render({ summary: { phase: TrackingPhase.Error, requestId: 'req-7' }, onRetry });
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('req-7');
    await act(async () => (host.querySelector('[role="alert"] button') as HTMLButtonElement).click());
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('tracking tắt thì báo chưa bật, không hiện số liệu', async () => {
    await render({ summary: ready(summary({ tracking_enabled: false })) });
    expect(host.textContent).toContain('chưa được bật');
    expect(host.textContent).not.toContain('Lượt bấm sản phẩm');
  });

  it('chưa có sự kiện nào: hiện khối trống và nút Gắn block', async () => {
    const onAddBlock = vi.fn();
    const empty = summary({
      totals: { clicks: 0, atc_direct: 0, atc_assisted: 0 },
      previous: { clicks: 0, atc_direct: 0, atc_assisted: 0 },
      buckets: [],
      top_products: [],
      top_contents: [],
    });
    await render({ summary: ready(empty), events: eventsOf([]), onAddBlock });
    const block = host.querySelector('section[aria-label="Chưa có dữ liệu"]');
    expect(block?.textContent).toContain('Chưa có lượt bấm nào từ block');
    expect(host.querySelector('section[aria-label="Sự kiện gần nhất"]')).toBeNull();
    await act(async () => (block?.querySelector('button') as HTMLButtonElement).click());
    expect(onAddBlock).toHaveBeenCalledTimes(1);
  });

  it('khoảng này không có số liệu nhưng vẫn có sự kiện cũ thì hiện biểu đồ bình thường', async () => {
    const quiet = summary({ totals: { clicks: 0, atc_direct: 0, atc_assisted: 0 }, top_products: [], top_contents: [] });
    await render({ summary: ready(quiet), events: eventsOf([eventItem()]) });
    expect(host.querySelector('section[aria-label="Chưa có dữ liệu"]')).toBeNull();
    expect(host.querySelector('section[aria-label="Sự kiện gần nhất"]')).not.toBeNull();
  });
});

describe('TrackingRangeTabs', () => {
  it('bốn khoảng, đánh dấu mục đang chọn, báo khi đổi', async () => {
    const onChange = vi.fn();
    await act(async () => root.render(<TrackingRangeTabs value={TrackingRange.Week} onChange={onChange} />));
    const buttons = [...host.querySelectorAll('button')];
    expect(buttons.map((button) => button.textContent)).toEqual(['Hôm nay', '7 ngày', '30 ngày', '6 tháng']);
    expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false', 'false']);
    await act(async () => buttons[2]?.click());
    expect(onChange).toHaveBeenCalledWith(TrackingRange.Month);
  });
});
