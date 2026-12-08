import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  findOpenFeedback: vi.fn(),
  createFeedback: vi.fn(),
  updateFeedback: vi.fn(),
  listFeedbackSince: vi.fn(),
  enqueueOpsEvent: vi.fn(),
}));

vi.mock('@/server/db/feedback.js', () => ({
  findOpenFeedback: mocks.findOpenFeedback,
  createFeedback: mocks.createFeedback,
  updateFeedback: mocks.updateFeedback,
  listFeedbackSince: mocks.listFeedbackSince,
}));
vi.mock('@/server/opsHub/events.js', () => ({ enqueueOpsEvent: mocks.enqueueOpsEvent }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { changeFeedbackStatus, recordMerchantFeedback, recordSupportReply } from '@/server/support/feedback';
import { FEEDBACK_TITLE_MAX_LENGTH, FeedbackStatus, OpsEventType } from '@/shared/constants/opsHub';

const NOW = new Date('2026-12-08T07:00:00.000Z');
const ORG = '200';
const message = (body: string, sender: 'merchant' | 'support' = 'merchant') => ({ id: 1, sender, body, created_at: NOW.toISOString() });
const row = (status: FeedbackStatus, overrides: Record<string, unknown> = {}) => ({
  id: 'fb-1',
  org_id: ORG,
  title: 'Lỗi block',
  status,
  shop_unread: false,
  created_at: NOW.toISOString(),
  updated_at: NOW.toISOString(),
  ...overrides,
});
const eventTypes = () => mocks.enqueueOpsEvent.mock.calls.map(([type]) => type);

describe('góp ý có trạng thái', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.updateFeedback.mockImplementation(async (_id: string, patch: Record<string, unknown>) => row(FeedbackStatus.WaitingReply, patch));
  });

  it('tin đầu tiên của shop tạo góp ý "Chờ trả lời", tiêu đề lấy từ nội dung (cắt gọn)', async () => {
    mocks.findOpenFeedback.mockResolvedValue(null);
    mocks.createFeedback.mockImplementation(async (orgId: string, title: string) => row(FeedbackStatus.WaitingReply, { org_id: orgId, title }));
    const long = 'Block không hiện trên điện thoại '.repeat(10);
    await recordMerchantFeedback(ORG, message(long), NOW);
    const title = mocks.createFeedback.mock.calls[0]?.[1] as string;
    expect(title.length).toBeLessThanOrEqual(FEEDBACK_TITLE_MAX_LENGTH);
    expect(eventTypes()).toEqual([OpsEventType.FeedbackCreated, OpsEventType.FeedbackMessage]);
  });

  it('shop nhắn tiếp khi đang chờ shop xác nhận: mở lại về "Chờ trả lời"', async () => {
    mocks.findOpenFeedback.mockResolvedValue(row(FeedbackStatus.AwaitingShopConfirm));
    await recordMerchantFeedback(ORG, message('Vẫn còn lỗi'), NOW);
    expect(mocks.updateFeedback).toHaveBeenCalledWith('fb-1', { shop_unread: false, status: FeedbackStatus.WaitingReply }, NOW);
    expect(eventTypes()).toEqual([OpsEventType.FeedbackStatusChanged, OpsEventType.FeedbackMessage]);
  });

  it('shop nhắn thêm khi đang sửa: giữ trạng thái, chỉ gửi tin', async () => {
    mocks.findOpenFeedback.mockResolvedValue(row(FeedbackStatus.InProgress));
    await recordMerchantFeedback(ORG, message('Bổ sung ảnh'), NOW);
    expect(mocks.updateFeedback).toHaveBeenCalledWith('fb-1', { shop_unread: false }, NOW);
    expect(eventTypes()).toEqual([OpsEventType.FeedbackMessage]);
  });

  it('hỗ trợ trả lời: đánh dấu shop chưa đọc; không có góp ý mở thì bỏ qua', async () => {
    mocks.findOpenFeedback.mockResolvedValue(row(FeedbackStatus.InProgress));
    await recordSupportReply(ORG, message('Đã sửa', 'support'), NOW);
    expect(mocks.updateFeedback).toHaveBeenCalledWith('fb-1', { shop_unread: true }, NOW);
    mocks.findOpenFeedback.mockResolvedValue(null);
    mocks.updateFeedback.mockClear();
    await recordSupportReply(ORG, message('Chào', 'support'), NOW);
    expect(mocks.updateFeedback).not.toHaveBeenCalled();
  });

  it('đổi trạng thái: cùng trạng thái thì không ghi; khác thì ghi và gửi sự kiện', async () => {
    const current = row(FeedbackStatus.InProgress);
    expect(await changeFeedbackStatus(current, FeedbackStatus.InProgress, 'x', NOW)).toBe(current);
    expect(mocks.updateFeedback).not.toHaveBeenCalled();
    await changeFeedbackStatus(current, FeedbackStatus.Confirmed, 'x', NOW);
    expect(mocks.updateFeedback).toHaveBeenCalledWith('fb-1', { status: FeedbackStatus.Confirmed }, NOW);
    expect(eventTypes()).toEqual([OpsEventType.FeedbackStatusChanged]);
  });

  it('lỗi DB không làm hỏng việc gửi tin của shop', async () => {
    mocks.findOpenFeedback.mockRejectedValue(new Error('db down'));
    await expect(recordMerchantFeedback(ORG, message('a'), NOW)).resolves.toBeNull();
  });
});
