// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlanResource } from '@/client/hooks/usePlanResource';
import { DashboardPage } from '@/client/pages/DashboardPage';
import { PlanContext } from '@/client/stores/planStore';
import { PLAN_LIMITS, PlanId, PlanStatus } from '@/shared/constants/plans';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@/client/hooks/useDashboard', () => ({
  DashboardPhase: { Loading: 'loading', Ready: 'ready', Error: 'error' },
  useDashboard: () => ({ state: { phase: 'loading' }, reload: vi.fn() }),
}));

const { useTrackingReport } = vi.hoisted(() => ({ useTrackingReport: vi.fn() }));
vi.mock('@/client/hooks/useTrackingReport', () => ({
  TrackingPhase: { Loading: 'loading', Ready: 'ready', Error: 'error' },
  useTrackingReport,
}));

const trialing: PlanResource = {
  plan: {
    enforced: true,
    plan: PlanId.Trial,
    status: PlanStatus.Trialing,
    trial_started_at: '2026-01-01T00:00:00.000Z',
    expires_at: '2026-01-15T12:00:00.000Z',
    days_left: 9,
    trial_ending: false,
    can_edit: true,
    limits: PLAN_LIMITS,
  },
  loading: false,
  failed: false,
  reload: vi.fn(),
};

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  useTrackingReport.mockReset();
  useTrackingReport.mockReturnValue({ summary: { phase: 'loading' }, events: { phase: 'loading' }, reload: vi.fn() });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

let search = '';

function LocationProbe() {
  search = useLocation().search;
  return null;
}

function currentSearch(): string {
  return search;
}

async function renderAt(url: string) {
  await act(async () =>
    root.render(
      <MemoryRouter key={url} initialEntries={[url]}>
        <PlanContext.Provider value={trialing}>
          <DashboardPage />
          <LocationProbe />
        </PlanContext.Provider>
      </MemoryRouter>,
    ),
  );
}

function rangeButtons(): HTMLButtonElement[] {
  return [...(host.querySelector('[aria-label="Khoảng thời gian báo cáo"]')?.querySelectorAll('button') ?? [])];
}

function rangeButton(label: string): HTMLButtonElement {
  const found = rangeButtons().find((button) => button.textContent === label);
  if (!found) throw new Error(`Không thấy nút ${label}`);
  return found;
}

function pressedLabels(groupLabel: string): string[] {
  const group = host.querySelector(`[aria-label="${groupLabel}"]`);
  return [...(group?.querySelectorAll('button[aria-pressed="true"]') ?? [])].map((button) => button.textContent ?? '');
}

describe('DashboardPage', () => {
  it('không còn thẻ dùng thử riêng khi đang dùng thử', async () => {
    await act(async () =>
      root.render(
        <MemoryRouter>
          <PlanContext.Provider value={trialing}>
            <DashboardPage />
          </PlanContext.Provider>
        </MemoryRouter>,
      ),
    );
    expect(host.textContent).toContain('Tổng quan');
    expect(host.textContent).not.toContain('Dùng thử còn');
    expect(host.textContent).not.toContain('Đăng ký gói');
    expect(host.textContent).not.toContain('Thanh toán 129k');
  });

  it('mặc định 7 ngày và Tất cả khi URL không có tham số', async () => {
    await renderAt('/dashboard');
    expect(useTrackingReport).toHaveBeenLastCalledWith('7d', 'all');
    expect(pressedLabels('Khoảng thời gian báo cáo')).toEqual(['7 ngày']);
  });

  it('đọc khoảng thời gian và bộ lọc từ URL; giá trị lạ thì về mặc định', async () => {
    await renderAt('/dashboard?range=30d&events=cart');
    expect(useTrackingReport).toHaveBeenLastCalledWith('30d', 'cart');
    await renderAt('/dashboard?range=abc&events=xyz');
    expect(useTrackingReport).toHaveBeenLastCalledWith('7d', 'all');
  });

  it('tên sản phẩm và nội dung trong bảng sự kiện dẫn tới block, giữ tham số Haravan, không dẫn nếu thiếu blog_id', async () => {
    const event = (overrides: Record<string, unknown>) => ({
      event_id: 'EventIdAAAAAAAAAAAAAAAA',
      type: 'atc_direct',
      occurred_at: '2026-12-05T04:48:12.000Z',
      clicked_at: null,
      source: 'block',
      method: 'direct',
      quantity: 1,
      block_index: 1,
      content_type: 'article',
      content_id: '5',
      content_title: 'Bài viết',
      content_blog_id: '9',
      product_id: '11',
      product_title: 'Áo khoác',
      variant_title: null,
      ...overrides,
    });
    const summary = {
      phase: 'ready',
      refreshing: false,
      data: {
        tracking_enabled: true,
        range: '7d',
        bucket: 'day',
        time_zone: 'Asia/Ho_Chi_Minh',
        from: '2026-11-28T17:00:00.000Z',
        to: '2026-12-05T05:00:00.000Z',
        totals: { clicks: 1, atc_direct: 1, atc_assisted: 0 },
        previous: { clicks: 0, atc_direct: 0, atc_assisted: 0 },
        buckets: [],
        top_products: [],
        top_contents: [],
      },
    };
    const events = {
      phase: 'ready',
      refreshing: false,
      data: {
        tracking_enabled: true,
        time_zone: 'Asia/Ho_Chi_Minh',
        items: [
          event({}),
          event({ event_id: 'EventIdBBBBBBBBBBBBBBBB', content_type: 'page', content_id: '7', content_blog_id: null, block_index: 0 }),
          event({ event_id: 'EventIdCCCCCCCCCCCCCCCC', content_blog_id: null }),
        ],
        next_cursor: null,
      },
    };
    useTrackingReport.mockReturnValue({ summary, events, reload: vi.fn() });
    await renderAt('/dashboard?orgid=123&block=4&range=30d');
    const rows = [...host.querySelectorAll('section[aria-label="Sự kiện gần nhất"] tbody tr')];
    const hrefs = (row: Element | undefined) => [...(row?.querySelectorAll('a') ?? [])].map((link) => link.getAttribute('href'));
    expect(hrefs(rows[0])).toEqual(['/content/articles/9/5?orgid=123&block=2', '/content/articles/9/5?orgid=123&block=2']);
    expect(hrefs(rows[1])).toEqual(['/content/pages/7?orgid=123&block=1', '/content/pages/7?orgid=123&block=1']);
    expect(hrefs(rows[2])).toEqual([]);
  });

  it('link Xem tất cả sự kiện mang theo tham số Haravan, khoảng thời gian và bộ lọc', async () => {
    const ready = (data: unknown) => ({ phase: 'ready', refreshing: false, data });
    useTrackingReport.mockReturnValue({
      summary: ready({
        tracking_enabled: true,
        range: '30d',
        bucket: 'day',
        time_zone: 'Asia/Ho_Chi_Minh',
        from: '2026-11-05T17:00:00.000Z',
        to: '2026-12-05T05:00:00.000Z',
        totals: { clicks: 1, atc_direct: 0, atc_assisted: 0 },
        previous: { clicks: 0, atc_direct: 0, atc_assisted: 0 },
        buckets: [],
        top_products: [],
        top_contents: [],
      }),
      events: ready({ tracking_enabled: true, time_zone: 'Asia/Ho_Chi_Minh', items: [], next_cursor: null }),
      reload: vi.fn(),
    });
    await renderAt('/dashboard?orgid=123&range=30d&events=cart&block=4');
    const link = [...host.querySelectorAll('a')].find((anchor) => anchor.textContent === 'Xem tất cả sự kiện');
    expect(link?.getAttribute('href')).toBe('/dashboard/events?orgid=123&range=30d&kind=cart');
  });

  it('đổi khoảng thời gian ghi lên URL, giữ tham số Haravan, và về mặc định thì bỏ tham số', async () => {
    await renderAt('/dashboard?orgid=123&shop=a.myharavan.com');
    await act(async () => rangeButton('30 ngày').click());
    expect(currentSearch()).toContain('orgid=123');
    expect(currentSearch()).toContain('shop=a.myharavan.com');
    expect(currentSearch()).toContain('range=30d');
    expect(useTrackingReport).toHaveBeenLastCalledWith('30d', 'all');
    await act(async () => rangeButton('7 ngày').click());
    expect(currentSearch()).not.toContain('range=');
    expect(currentSearch()).toContain('orgid=123');
  });
});
