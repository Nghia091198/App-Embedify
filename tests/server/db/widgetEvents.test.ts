import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  upsert: vi.fn(),
  from: vi.fn(),
}));
vi.mock('@/server/db/client.js', () => ({ getSupabaseAdmin: () => ({ from: mocks.from }) }));

import { insertWidgetEvents, type WidgetEventRow } from '@/server/db/widgetEvents';

const ROW: WidgetEventRow = {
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
  occurred_at: '2026-12-04T00:00:00.000Z',
};

describe('insertWidgetEvents', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.from.mockReturnValue({ upsert: mocks.upsert });
    mocks.upsert.mockResolvedValue({ error: null });
  });

  it('upsert vào widget_events với onConflict event_id và ignoreDuplicates (gửi lặp không đếm đôi)', async () => {
    await insertWidgetEvents([ROW]);
    expect(mocks.from).toHaveBeenCalledWith('widget_events');
    expect(mocks.upsert).toHaveBeenCalledWith([ROW], { onConflict: 'event_id', ignoreDuplicates: true });
  });

  it('danh sách rỗng → không gọi DB', async () => {
    await insertWidgetEvents([]);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('DB trả lỗi → ném lỗi', async () => {
    mocks.upsert.mockResolvedValue({ error: new Error('boom') });
    await expect(insertWidgetEvents([ROW])).rejects.toThrow('boom');
  });
});
