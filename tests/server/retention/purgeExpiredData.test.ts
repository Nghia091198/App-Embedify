import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { warn, info } = vi.hoisted(() => ({ warn: vi.fn(), info: vi.fn() }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info, warn, error: vi.fn(), child: vi.fn() }),
}));
vi.mock('@/server/db/dataRetention.js', () => ({ purgeExpiredWidgetData: vi.fn() }));

import {
  isDataPurgeEnabled,
  PURGE_BATCH_ROWS,
  PURGE_INITIAL_DELAY_MS,
  PURGE_INTERVAL_MS,
  PURGE_MAX_ROUNDS,
  purgeExpiredData,
  retentionCutoff,
  startRetentionSchedule,
} from '@/server/retention/purgeExpiredData';
import { DATA_RETENTION_DAYS, MS_PER_DAY, PLAN_LIMITS } from '@/shared/constants/plans';

const NOW = new Date('2026-12-06T01:00:00.000Z');
const counts = (events: number, history: number) => ({ widget_events: events, widget_block_history: history });

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('thời hạn lưu dữ liệu', () => {
  it('app chỉ cho xem 6 tháng, DB giữ 8 tháng (240 ngày)', () => {
    expect(PLAN_LIMITS.historyDays).toBe(180);
    expect(PLAN_LIMITS.analyticsDays).toBe(180);
    expect(DATA_RETENTION_DAYS).toBe(240);
    expect(DATA_RETENTION_DAYS).toBeGreaterThan(PLAN_LIMITS.historyDays);
    expect(DATA_RETENTION_DAYS).toBeGreaterThan(PLAN_LIMITS.analyticsDays);
  });

  it('mốc xoá là hiện tại trừ 240 ngày', () => {
    expect(retentionCutoff(NOW).getTime()).toBe(NOW.getTime() - 240 * MS_PER_DAY);
    expect(retentionCutoff(NOW).toISOString()).toBe('2026-04-10T01:00:00.000Z');
  });
});

describe('purgeExpiredData', () => {
  it('gọi một lần với mốc đúng; ít hơn một lô thì dừng', async () => {
    const purge = vi.fn().mockResolvedValue(counts(12, 3));
    const total = await purgeExpiredData({ now: NOW, purge });
    expect(purge).toHaveBeenCalledTimes(1);
    expect(purge).toHaveBeenCalledWith(retentionCutoff(NOW), PURGE_BATCH_ROWS);
    expect(total).toEqual(counts(12, 3));
  });

  it('đầy lô thì gọi tiếp tới khi hết, cộng dồn số dòng', async () => {
    const purge = vi
      .fn()
      .mockResolvedValueOnce(counts(5000, 100))
      .mockResolvedValueOnce(counts(5000, 0))
      .mockResolvedValueOnce(counts(7, 0));
    const total = await purgeExpiredData({ now: NOW, purge });
    expect(purge).toHaveBeenCalledTimes(3);
    expect(total).toEqual(counts(10_007, 100));
  });

  it('một trong hai bảng đầy lô vẫn gọi tiếp', async () => {
    const purge = vi.fn().mockResolvedValueOnce(counts(0, 5000)).mockResolvedValueOnce(counts(0, 1));
    await purgeExpiredData({ now: NOW, purge });
    expect(purge).toHaveBeenCalledTimes(2);
  });

  it('không lặp vô hạn: dừng ở số vòng tối đa', async () => {
    const purge = vi.fn().mockResolvedValue(counts(5000, 5000));
    await purgeExpiredData({ now: NOW, purge });
    expect(purge).toHaveBeenCalledTimes(PURGE_MAX_ROUNDS);
  });

  it('không có gì để xoá thì trả 0', async () => {
    const purge = vi.fn().mockResolvedValue(counts(0, 0));
    expect(await purgeExpiredData({ now: NOW, purge })).toEqual(counts(0, 0));
  });

  it('lỗi từ DB được ném ra cho nơi gọi xử lý', async () => {
    const purge = vi.fn().mockRejectedValue(new Error('db down'));
    await expect(purgeExpiredData({ now: NOW, purge })).rejects.toThrow('db down');
  });
});

describe('isDataPurgeEnabled', () => {
  it('bật mặc định; chỉ DATA_PURGE_ENABLED=false mới tắt', () => {
    vi.stubEnv('DATA_PURGE_ENABLED', '');
    expect(isDataPurgeEnabled()).toBe(true);
    vi.stubEnv('DATA_PURGE_ENABLED', 'true');
    expect(isDataPurgeEnabled()).toBe(true);
    vi.stubEnv('DATA_PURGE_ENABLED', ' FALSE ');
    expect(isDataPurgeEnabled()).toBe(false);
  });
});

describe('startRetentionSchedule', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    warn.mockClear();
    info.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('chưa chạy lúc khởi động; chạy sau độ trễ đầu rồi lặp mỗi 24 giờ', async () => {
    const run = vi.fn().mockResolvedValue(counts(1, 0));
    startRetentionSchedule({ run, enabled: () => true });
    expect(run).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(PURGE_INITIAL_DELAY_MS);
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(PURGE_INTERVAL_MS);
    expect(run).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(PURGE_INTERVAL_MS);
    expect(run).toHaveBeenCalledTimes(3);
  });

  it('ghi log khi có xoá; không ghi log khi không xoá gì', async () => {
    const run = vi.fn().mockResolvedValueOnce(counts(4, 2)).mockResolvedValue(counts(0, 0));
    startRetentionSchedule({ run, enabled: () => true, initialDelayMs: 10, intervalMs: 1000 });
    await vi.advanceTimersByTimeAsync(10);
    expect(info).toHaveBeenCalledWith('retention purge done', expect.objectContaining({ widget_events: 4, widget_block_history: 2, retention_days: 240 }));
    info.mockClear();
    await vi.advanceTimersByTimeAsync(1000);
    expect(info).not.toHaveBeenCalled();
  });

  it('tắt bằng cờ thì không xoá gì', async () => {
    const run = vi.fn().mockResolvedValue(counts(1, 1));
    startRetentionSchedule({ run, enabled: () => false, initialDelayMs: 10, intervalMs: 1000 });
    await vi.advanceTimersByTimeAsync(5000);
    expect(run).not.toHaveBeenCalled();
  });

  it('một lượt đang chạy thì bỏ qua lượt trùng', async () => {
    let release: (value: ReturnType<typeof counts>) => void = () => undefined;
    const run = vi.fn(() => new Promise<ReturnType<typeof counts>>((resolve) => {
      release = resolve;
    }));
    startRetentionSchedule({ run, enabled: () => true, initialDelayMs: 10, intervalMs: 100 });
    await vi.advanceTimersByTimeAsync(500);
    expect(run).toHaveBeenCalledTimes(1);
    release(counts(0, 0));
    await vi.advanceTimersByTimeAsync(100);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('lỗi thì chỉ ghi cảnh báo, các lượt sau vẫn chạy', async () => {
    const run = vi.fn().mockRejectedValueOnce(new Error('db down')).mockResolvedValue(counts(0, 0));
    startRetentionSchedule({ run, enabled: () => true, initialDelayMs: 10, intervalMs: 1000 });
    await vi.advanceTimersByTimeAsync(10);
    expect(warn).toHaveBeenCalledWith('retention purge failed', expect.objectContaining({ err: expect.any(Error) }));
    await vi.advanceTimersByTimeAsync(1000);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('hàm dừng huỷ cả hai bộ hẹn giờ', async () => {
    const run = vi.fn().mockResolvedValue(counts(0, 0));
    const stop = startRetentionSchedule({ run, enabled: () => true, initialDelayMs: 10, intervalMs: 100 });
    stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(run).not.toHaveBeenCalled();
  });
});
