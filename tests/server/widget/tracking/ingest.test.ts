import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TrackEvent } from '@/shared/schemas/trackEvents';

const { insertWidgetEvents } = vi.hoisted(() => ({ insertWidgetEvents: vi.fn() }));
vi.mock('@/server/db/widgetEvents.js', () => ({ insertWidgetEvents }));
vi.mock('@/server/db/sessionStore.js', () => ({ hasHaravanSessionForOrg: vi.fn() }));

import { clampOccurredAt, ingestTrackEvents, toWidgetEventRow } from '@/server/widget/tracking/ingest';

const NOW = 1_800_000_000_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60_000;

function event(overrides: Partial<TrackEvent> = {}): TrackEvent {
  return {
    event_id: 'evt_AbCdEf012345',
    type: 'product_click',
    org_id: '1',
    content_type: 'article',
    content_id: '123',
    block_index: 0,
    product_id: '5005',
    visitor_id: 'visitorAbCdEf123456',
    render_mode: 'iframe',
    source: 'block',
    method: 'direct',
    occurred_at: NOW - 1_000,
    ...overrides,
  };
}

const orgs = { isInstalled: vi.fn(async (orgId: string) => orgId === '1' || orgId === '2') };

describe('clampOccurredAt', () => {
  it('giữ nguyên thời điểm hợp lý', () => {
    expect(clampOccurredAt(NOW - 3_000, NOW)).toBe(NOW - 3_000);
    expect(clampOccurredAt(NOW - DAY_MS, NOW)).toBe(NOW - DAY_MS);
    expect(clampOccurredAt(NOW + 5 * MINUTE_MS, NOW)).toBe(NOW + 5 * MINUTE_MS);
  });

  it('quá cũ (hơn 24 giờ) hoặc ở tương lai (hơn 5 phút) → dùng giờ server', () => {
    expect(clampOccurredAt(NOW - DAY_MS - 1, NOW)).toBe(NOW);
    expect(clampOccurredAt(NOW + 5 * MINUTE_MS + 1, NOW)).toBe(NOW);
  });
});

describe('toWidgetEventRow', () => {
  it('ánh xạ trường, trường tuỳ chọn thiếu → null, occurred_at là ISO', () => {
    expect(toWidgetEventRow(event(), NOW)).toEqual({
      event_id: 'evt_AbCdEf012345',
      org_id: '1',
      type: 'product_click',
      content_type: 'article',
      content_id: '123',
      block_index: 0,
      product_id: '5005',
      variant_id: null,
      quantity: null,
      visitor_id: 'visitorAbCdEf123456',
      render_mode: 'iframe',
      theme_family: null,
      source: 'block',
      method: 'direct',
      occurred_at: new Date(NOW - 1_000).toISOString(),
    });
  });

  it('giữ variant_id, quantity, theme_family khi có', () => {
    const row = toWidgetEventRow(event({ variant_id: '9001000001', quantity: 2, theme_family: 'FOX' }), NOW);
    expect(row).toMatchObject({ variant_id: '9001000001', quantity: 2, theme_family: 'FOX' });
  });
});

describe('ingestTrackEvents', () => {
  beforeEach(() => vi.clearAllMocks());

  it('chỉ ghi sự kiện của shop đang cài, bỏ qua org lạ', async () => {
    const result = await ingestTrackEvents({
      events: [event(), event({ event_id: 'evt_unknownorg01', org_id: '999' }), event({ event_id: 'evt_secondorg01', org_id: '2' })],
      nowMs: NOW,
      orgs,
    });
    expect(result).toEqual({ kind: 'stored', stored: 2 });
    const rows = insertWidgetEvents.mock.calls[0]?.[0] as Array<{ event_id: string }>;
    expect(rows.map((row) => row.event_id)).toEqual(['evt_AbCdEf012345', 'evt_secondorg01']);
  });

  it('không có org nào đang cài → không ghi', async () => {
    const result = await ingestTrackEvents({ events: [event({ org_id: '999' })], nowMs: NOW, orgs });
    expect(result).toEqual({ kind: 'no_installed_org' });
    expect(insertWidgetEvents).not.toHaveBeenCalled();
  });

  it('mỗi org chỉ tra một lần dù batch có nhiều sự kiện', async () => {
    await ingestTrackEvents({
      events: [event(), event({ event_id: 'evt_AbCdEf012346' }), event({ event_id: 'evt_AbCdEf012347' })],
      nowMs: NOW,
      orgs,
    });
    expect(orgs.isInstalled).toHaveBeenCalledTimes(1);
  });

  it('occurred_at bị cắt về giờ server khi lệch quá nhiều', async () => {
    await ingestTrackEvents({ events: [event({ occurred_at: NOW - 3 * DAY_MS })], nowMs: NOW, orgs });
    const rows = insertWidgetEvents.mock.calls[0]?.[0] as Array<{ occurred_at: string }>;
    expect(rows[0]?.occurred_at).toBe(new Date(NOW).toISOString());
  });
});
