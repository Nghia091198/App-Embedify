import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listDueOpsOutbox: vi.fn(),
  markOpsOutboxSent: vi.fn(),
  markOpsOutboxFailed: vi.fn(),
  deleteOpsOutbox: vi.fn(),
  postToOpsHub: vi.fn(),
}));

vi.mock('@/server/db/opsOutbox.js', () => ({
  listDueOpsOutbox: mocks.listDueOpsOutbox,
  markOpsOutboxSent: mocks.markOpsOutboxSent,
  markOpsOutboxFailed: mocks.markOpsOutboxFailed,
  deleteOpsOutbox: mocks.deleteOpsOutbox,
}));
vi.mock('@/server/opsHub/hubClient.js', () => ({ OpsHubPath: { Events: '/api/ingest/v1/events', Snapshot: '/api/ingest/v1/snapshot' }, postToOpsHub: mocks.postToOpsHub }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import type { OpsHubConfig } from '@/server/opsHub/config';
import { flushOpsOutbox, retryDelayMs } from '@/server/opsHub/sender';
import { OPS_OUTBOX_GIVE_UP_MS, OPS_RETRY_BASE_MS, OPS_RETRY_MAX_MS, OPS_SCHEMA_VERSION } from '@/shared/constants/opsHub';

const CONFIG: OpsHubConfig = { enabled: true, url: 'https://hub.test', appId: 'embedify', secret: 's', appVersion: '1.0', adminAppPath: '/admin/apps' };
const NOW = new Date('2026-12-08T07:00:00.000Z');

const row = (id: number, createdAt = NOW, attempts = 0) => ({
  id,
  event_id: `e-${id}`,
  type: 'shop.installed',
  org_id: '200',
  payload: { shop: { org_id: '200' } },
  occurred_at: createdAt.toISOString(),
  created_at: createdAt.toISOString(),
  attempts,
});

describe('gửi sự kiện về Ops Hub', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('thời gian chờ thử lại tăng gấp đôi, có trần', () => {
    expect(retryDelayMs(1)).toBe(OPS_RETRY_BASE_MS);
    expect(retryDelayMs(2)).toBe(OPS_RETRY_BASE_MS * 2);
    expect(retryDelayMs(3)).toBe(OPS_RETRY_BASE_MS * 4);
    expect(retryDelayMs(50)).toBe(OPS_RETRY_MAX_MS);
  });

  it('gửi thành công: một lô đúng mẫu, đánh dấu đã gửi', async () => {
    mocks.listDueOpsOutbox.mockResolvedValue([row(1), row(2)]);
    mocks.postToOpsHub.mockResolvedValue({ ok: true, status: 200, error: null });
    expect(await flushOpsOutbox(CONFIG, NOW)).toEqual({ sent: 2, failed: 0, dropped: 0 });
    const [, path, body] = mocks.postToOpsHub.mock.calls[0] ?? [];
    expect(path).toBe('/api/ingest/v1/events');
    expect(body).toMatchObject({ schema_version: OPS_SCHEMA_VERSION, app_id: 'embedify', app_version: '1.0' });
    expect(body.events.map((event: { event_id: string }) => event.event_id)).toEqual(['e-1', 'e-2']);
    expect(body.events[0]).toMatchObject({ type: 'shop.installed', org_id: '200', data: { shop: { org_id: '200' } } });
    expect(mocks.markOpsOutboxSent).toHaveBeenCalledWith([1, 2], NOW);
  });

  it('Hub lỗi: giữ lại, tăng số lần thử và hẹn giờ gửi lại', async () => {
    mocks.listDueOpsOutbox.mockResolvedValue([row(1, NOW, 2)]);
    mocks.postToOpsHub.mockResolvedValue({ ok: false, status: 503, error: 'http_503' });
    expect(await flushOpsOutbox(CONFIG, NOW)).toEqual({ sent: 0, failed: 1, dropped: 0 });
    expect(mocks.markOpsOutboxSent).not.toHaveBeenCalled();
    expect(mocks.markOpsOutboxFailed).toHaveBeenCalledWith([1], 3, new Date(NOW.getTime() + retryDelayMs(3)), 'http_503');
  });

  it('sự kiện quá 48 giờ chưa gửi được thì bỏ (snapshot hằng ngày sẽ bù)', async () => {
    const old = new Date(NOW.getTime() - OPS_OUTBOX_GIVE_UP_MS - 1);
    mocks.listDueOpsOutbox.mockResolvedValue([row(1, old)]);
    expect(await flushOpsOutbox(CONFIG, NOW)).toEqual({ sent: 0, failed: 0, dropped: 1 });
    expect(mocks.deleteOpsOutbox).toHaveBeenCalledWith([1]);
    expect(mocks.postToOpsHub).not.toHaveBeenCalled();
  });

  it('không có gì để gửi thì không gọi Hub', async () => {
    mocks.listDueOpsOutbox.mockResolvedValue([]);
    expect(await flushOpsOutbox(CONFIG, NOW)).toEqual({ sent: 0, failed: 0, dropped: 0 });
    expect(mocks.postToOpsHub).not.toHaveBeenCalled();
  });
});
