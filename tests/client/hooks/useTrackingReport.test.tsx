// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { invalidateSWR } from '@/client/hooks/useSWRResource';
import { TrackingPhase, useTrackingReport } from '@/client/hooks/useTrackingReport';
import { TRACKING_REFRESH_MS, TrackingEventFilter, TrackingRange } from '@/shared/constants/trackingReport';
import type { TrackingEventsResponse, TrackingSummaryResponse } from '@/shared/types/trackingReport';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { getTrackingSummary, listTrackingEvents } = vi.hoisted(() => ({
  getTrackingSummary: vi.fn(),
  listTrackingEvents: vi.fn(),
}));
vi.mock('@/client/services/trackingService', () => ({ getTrackingSummary, listTrackingEvents }));

const SUMMARY: TrackingSummaryResponse = {
  tracking_enabled: true,
  range: TrackingRange.Week,
  bucket: 'day',
  time_zone: 'Asia/Ho_Chi_Minh',
  from: '2026-11-28T17:00:00.000Z',
  to: '2026-12-05T00:37:00.000Z',
  totals: { clicks: 1, atc_direct: 0, atc_assisted: 0 },
  previous: { clicks: 0, atc_direct: 0, atc_assisted: 0 },
  buckets: [],
  top_products: [],
  top_contents: [],
};

const EVENTS: TrackingEventsResponse = { tracking_enabled: true, time_zone: 'Asia/Ho_Chi_Minh', items: [], next_cursor: null };

let snapshot: ReturnType<typeof useTrackingReport> | null = null;

function Probe({ range, kind }: { range: TrackingRange; kind: TrackingEventFilter }) {
  snapshot = useTrackingReport(range, kind);
  return null;
}

let host: HTMLElement;
let root: Root;

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
}

async function mount(range: TrackingRange, kind: TrackingEventFilter) {
  await act(async () => root.render(<Probe range={range} kind={kind} />));
}

beforeEach(() => {
  vi.useFakeTimers();
  setVisibility('visible');
  invalidateSWR('tracking-');
  getTrackingSummary.mockReset();
  listTrackingEvents.mockReset();
  getTrackingSummary.mockResolvedValue({ ok: true, data: SUMMARY, requestId: null });
  listTrackingEvents.mockResolvedValue({ ok: true, data: EVENTS, requestId: null });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
  snapshot = null;
});

describe('useTrackingReport', () => {
  it('tải tổng hợp và sự kiện, trả về dữ liệu', async () => {
    await mount(TrackingRange.Month, TrackingEventFilter.All);
    expect(getTrackingSummary).toHaveBeenCalledWith(TrackingRange.Month);
    expect(listTrackingEvents).toHaveBeenCalledWith({ kind: TrackingEventFilter.All });
    expect(snapshot?.summary).toMatchObject({ phase: TrackingPhase.Ready, data: SUMMARY });
    expect(snapshot?.events).toMatchObject({ phase: TrackingPhase.Ready, data: EVENTS });
  });

  it('làm mới mỗi 30 giây khi tab đang hiển thị', async () => {
    await mount(TrackingRange.HalfYear, TrackingEventFilter.Cart);
    expect(getTrackingSummary).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(TRACKING_REFRESH_MS);
    });
    expect(getTrackingSummary).toHaveBeenCalledTimes(2);
    expect(listTrackingEvents).toHaveBeenCalledTimes(2);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(TRACKING_REFRESH_MS);
    });
    expect(getTrackingSummary).toHaveBeenCalledTimes(3);
  });

  it('không làm mới khi tab bị ẩn', async () => {
    await mount(TrackingRange.Today, TrackingEventFilter.Click);
    setVisibility('hidden');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(TRACKING_REFRESH_MS * 3);
    });
    expect(getTrackingSummary).toHaveBeenCalledTimes(1);
    expect(listTrackingEvents).toHaveBeenCalledTimes(1);
  });

  it('dừng làm mới khi rời màn hình', async () => {
    await mount(TrackingRange.Today, TrackingEventFilter.Cart);
    await act(async () => root.render(null));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(TRACKING_REFRESH_MS * 2);
    });
    expect(getTrackingSummary).toHaveBeenCalledTimes(1);
  });

  it('lỗi tải thì trả pha lỗi kèm mã yêu cầu', async () => {
    getTrackingSummary.mockResolvedValue({ ok: false, data: null, requestId: 'req-42' });
    await mount(TrackingRange.Week, TrackingEventFilter.Click);
    expect(snapshot?.summary).toEqual({ phase: TrackingPhase.Error, requestId: 'req-42' });
  });
});
