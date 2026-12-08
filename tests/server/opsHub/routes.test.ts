import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  findOpsCommandResult: vi.fn(),
  saveOpsCommand: vi.fn(),
  updateShopBilling: vi.fn(),
  emitShopEvent: vi.fn(),
  getFeedback: vi.fn(),
  changeFeedbackStatus: vi.fn(),
  sendSupportReplyFromOps: vi.fn(),
}));

vi.mock('@/server/db/opsCommands.js', () => ({ findOpsCommandResult: mocks.findOpsCommandResult, saveOpsCommand: mocks.saveOpsCommand }));
vi.mock('@/server/db/shopInstalls.js', () => ({ updateShopBilling: mocks.updateShopBilling }));
vi.mock('@/server/opsHub/events.js', () => ({ emitShopEvent: mocks.emitShopEvent }));
vi.mock('@/server/db/feedback.js', () => ({ getFeedback: mocks.getFeedback }));
vi.mock('@/server/support/feedback.js', () => ({ changeFeedbackStatus: mocks.changeFeedbackStatus }));
vi.mock('@/server/support/supportChat.js', () => ({ sendSupportReplyFromOps: mocks.sendSupportReplyFromOps }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { createHonoApp } from '@/server/hono/createApp';
import { registerOpsHubRoutes } from '@/server/opsHub/routes';
import { signOpsBody } from '@/server/opsHub/signature';
import { ApiRoute } from '@/shared/constants/apiRoutes';
import { FeedbackStatus, OpsEventType, OpsHeader } from '@/shared/constants/opsHub';

const SECRET = 'hub-secret';
const APP_ID = 'embedify';
const ORG = '200';

function app() {
  const hono = createHonoApp();
  registerOpsHubRoutes(hono);
  return hono;
}

function send(command: unknown, options: { appId?: string; secret?: string; skewSec?: number } = {}) {
  const body = JSON.stringify(command);
  const timestamp = Math.floor(Date.now() / 1000) - (options.skewSec ?? 0);
  return app().request(ApiRoute.OpsCommands, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      [OpsHeader.App]: options.appId ?? APP_ID,
      [OpsHeader.Timestamp]: String(timestamp),
      [OpsHeader.Signature]: signOpsBody(options.secret ?? SECRET, timestamp, body),
    },
    body,
  });
}

const command = (type: string, data: Record<string, unknown> = {}, commandId = 'cmd-1') => ({ schema_version: 1, command_id: commandId, type, org_id: ORG, data });
const feedbackRow = { id: 'fb-1', org_id: ORG, title: 'Lỗi block', status: FeedbackStatus.WaitingReply, shop_unread: false, created_at: '', updated_at: '' };

describe('POST /api/ops/v1/commands', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('OPS_HUB_URL', 'https://hub.test');
    vi.stubEnv('OPS_HUB_APP_ID', APP_ID);
    vi.stubEnv('OPS_HUB_SECRET', SECRET);
    mocks.findOpsCommandResult.mockResolvedValue(null);
    mocks.updateShopBilling.mockResolvedValue(true);
    mocks.getFeedback.mockResolvedValue(feedbackRow);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('chưa cấu hình Ops Hub → 404, không làm gì', async () => {
    vi.stubEnv('OPS_HUB_SECRET', '');
    expect((await send(command('shop.lock'))).status).toBe(404);
    expect(mocks.updateShopBilling).not.toHaveBeenCalled();
  });

  it('sai app, sai khoá hoặc lệch giờ → 401', async () => {
    expect((await send(command('shop.lock'), { appId: 'khac' })).status).toBe(401);
    expect((await send(command('shop.lock'), { secret: 'sai' })).status).toBe(401);
    expect((await send(command('shop.lock'), { skewSec: 3600 })).status).toBe(401);
    expect(mocks.updateShopBilling).not.toHaveBeenCalled();
  });

  it('lệnh lạ → 400 unsupported_command; thiếu dữ liệu → 400 invalid_command', async () => {
    const unknown = await send(command('shop.delete'));
    expect(unknown.status).toBe(400);
    expect(await unknown.json()).toMatchObject({ error: 'unsupported_command' });
    const invalid = await send(command('trial.extend', { trial_ends_at: 'không phải ngày' }));
    expect(await invalid.json()).toMatchObject({ error: 'invalid_command' });
  });

  it('khoá shop: ghi locked_at + lý do, gửi shop.locked, lưu kết quả để chống chạy trùng', async () => {
    const res = await send(command('shop.lock', { reason: 'Không thanh toán' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(mocks.updateShopBilling).toHaveBeenCalledWith(ORG, expect.objectContaining({ lock_reason: 'Không thanh toán', locked_at: expect.any(String) }), expect.any(Date));
    expect(mocks.emitShopEvent).toHaveBeenCalledWith(OpsEventType.ShopLocked, ORG, expect.any(Date));
    expect(mocks.saveOpsCommand).toHaveBeenCalledWith({ commandId: 'cmd-1', type: 'shop.lock', orgId: ORG, result: { ok: true } });
  });

  it('mở khoá, gia hạn dùng thử, miễn phí: cập nhật đúng cột và gửi sự kiện tương ứng', async () => {
    await send(command('shop.unlock', {}, 'c2'));
    expect(mocks.updateShopBilling).toHaveBeenLastCalledWith(ORG, { locked_at: null, lock_reason: null }, expect.any(Date));
    expect(mocks.emitShopEvent).toHaveBeenLastCalledWith(OpsEventType.ShopUnlocked, ORG, expect.any(Date));

    await send(command('trial.extend', { trial_ends_at: '2027-01-31T16:59:00.000Z' }, 'c3'));
    expect(mocks.updateShopBilling).toHaveBeenLastCalledWith(ORG, { trial_ends_override: '2027-01-31T16:59:00.000Z' }, expect.any(Date));
    expect(mocks.emitShopEvent).toHaveBeenLastCalledWith(OpsEventType.BillingChanged, ORG, expect.any(Date));

    await send(command('shop.comp', { note: 'Đối tác' }, 'c4'));
    expect(mocks.updateShopBilling).toHaveBeenLastCalledWith(ORG, { comped: true, comped_note: 'Đối tác' }, expect.any(Date));
  });

  it('shop không có trong danh bạ → 404 shop_not_found', async () => {
    mocks.updateShopBilling.mockResolvedValue(false);
    const res = await send(command('shop.lock'));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ ok: false, error: 'shop_not_found' });
    expect(mocks.emitShopEvent).not.toHaveBeenCalled();
  });

  it('lệnh đã chạy rồi: trả lại kết quả cũ, không chạy lần hai', async () => {
    mocks.findOpsCommandResult.mockResolvedValue({ ok: true });
    const res = await send(command('shop.lock'));
    expect(await res.json()).toEqual({ ok: true, duplicate: true });
    expect(mocks.updateShopBilling).not.toHaveBeenCalled();
  });

  it('trả lời góp ý và đổi trạng thái góp ý', async () => {
    await send(command('feedback.reply', { feedback_id: 'fb-1', body: 'Đã sửa xong ạ' }, 'c5'));
    expect(mocks.sendSupportReplyFromOps).toHaveBeenCalledWith(ORG, 'Đã sửa xong ạ', expect.anything());

    await send(command('feedback.set_status', { feedback_id: 'fb-1', status: FeedbackStatus.AwaitingShopConfirm }, 'c6'));
    expect(mocks.changeFeedbackStatus).toHaveBeenCalledWith(feedbackRow, FeedbackStatus.AwaitingShopConfirm, 'Lỗi block', expect.any(Date));

    mocks.getFeedback.mockResolvedValue(null);
    const missing = await send(command('feedback.reply', { feedback_id: 'x', body: 'a' }, 'c7'));
    expect(missing.status).toBe(404);
  });
});
