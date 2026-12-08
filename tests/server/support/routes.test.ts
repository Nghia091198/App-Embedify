import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const {
  getHaravanSessionById,
  updateSessionTokens,
  refreshTokens,
  sendTelegramMessage,
  createForumTopic,
  insertSupportMessage,
  listSupportMessages,
  findOrgIdByTelegramMessageId,
  findTopicIdByOrgId,
  findOrgIdByTopicId,
  saveTopicForOrg,
  deleteTopicForOrg,
} = vi.hoisted(() => ({
    findTopicIdByOrgId: vi.fn(),
    findOrgIdByTopicId: vi.fn(),
    saveTopicForOrg: vi.fn(),
    deleteTopicForOrg: vi.fn(),
    createForumTopic: vi.fn(),
    getHaravanSessionById: vi.fn(),
    updateSessionTokens: vi.fn(),
    refreshTokens: vi.fn(),
    sendTelegramMessage: vi.fn(),
    insertSupportMessage: vi.fn(),
    listSupportMessages: vi.fn(),
    findOrgIdByTelegramMessageId: vi.fn(),
  }));

vi.mock('@/server/db/sessionStore.js', () => ({ getHaravanSessionById, updateSessionTokens }));
vi.mock('@/server/haravan/auth/oauth.js', () => ({ refreshTokens }));
vi.mock('@/server/lib/telegram/telegramClient.js', () => ({ sendTelegramMessage, createForumTopic }));
vi.mock('@/server/db/supportThreads.js', () => ({ findTopicIdByOrgId, findOrgIdByTopicId, saveTopicForOrg, deleteTopicForOrg }));
vi.mock('@/server/db/supportMessages.js', () => ({ insertSupportMessage, listSupportMessages, findOrgIdByTelegramMessageId }));
vi.mock('@/server/db/feedback.js', () => ({
  findOpenFeedback: vi.fn(async () => null),
  getFeedback: vi.fn(async () => null),
  createFeedback: vi.fn(async (orgId: string, title: string) => ({ id: 'fb1', org_id: orgId, title, status: 'waiting_reply', shop_unread: false, created_at: '', updated_at: '' })),
  updateFeedback: vi.fn(),
  listFeedbackSince: vi.fn(async () => []),
}));
vi.mock('@/server/widget/publicApi/handlers.js', () => ({ loadPublicBlocks: vi.fn() }));
vi.mock('@/server/api/storefrontProxy.js', () => ({ addToStorefrontCart: vi.fn() }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { buildHonoApp, HONO_ROUTES } from '@/server/hono/app';
import { createHonoApp } from '@/server/hono/createApp';
import { createRateLimiter } from '@/server/lib/rateLimit';
import { registerSupportRoutes } from '@/server/support/routes';
import { TELEGRAM_HINT } from '@/server/support/supportChat';
import { ApiRoute } from '@/shared/constants/apiRoutes';

const ORG_ID = '200000883969';
const CHAT_ID = '-1001234';
const SECRET = 'webhook-secret-123';
const COOKIE = { Cookie: 'wg_sid=sess-1' };

function sessionRow() {
  return {
    id: 'sess-1',
    user_sub: 'user-1',
    user_email: null,
    user_name: null,
    orgid: ORG_ID,
    orgname: 'Shop Áo Đẹp',
    access_token: 'access-1',
    id_token: null,
    refresh_token: 'refresh-1',
    token_expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    scope: null,
    shop_info: { shop_domain: 'aodep.myharavan.com' },
  };
}

const message = (id: number, sender: 'merchant' | 'support', body: string) => ({ id, sender, body, created_at: '2026-12-08T01:00:00.000Z' });

function enableTelegram() {
  vi.stubEnv('TELEGRAM_BOT_TOKEN', '123:abc');
  vi.stubEnv('TELEGRAM_CHAT_ID', CHAT_ID);
  vi.stubEnv('TELEGRAM_WEBHOOK_SECRET', SECRET);
}

const app = () => buildHonoApp();
const postMessage = (body: unknown, target = app()) =>
  target.request(ApiRoute.AdminSupportMessages, { method: 'POST', headers: { ...COOKIE, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const webhook = (update: unknown, secret: string | null = SECRET) =>
  app().request(ApiRoute.TelegramWebhook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(secret ? { 'X-Telegram-Bot-Api-Secret-Token': secret } : {}) },
    body: JSON.stringify(update),
  });

describe('chat hỗ trợ qua Telegram', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    enableTelegram();
    getHaravanSessionById.mockResolvedValue(sessionRow());
    sendTelegramMessage.mockResolvedValue({ ok: true, messageId: 555, status: 200, topicMissing: false });
    createForumTopic.mockResolvedValue({ ok: true, topicId: 77, status: 200 });
    findTopicIdByOrgId.mockResolvedValue(null);
    findOrgIdByTopicId.mockResolvedValue(null);
    insertSupportMessage.mockImplementation(async ({ sender, body }: { sender: 'merchant' | 'support'; body: string }) => message(1, sender, body));
    listSupportMessages.mockResolvedValue([message(1, 'merchant', 'Xin chào'), message(2, 'support', 'Chào shop')]);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('đã đăng ký đường dẫn trong HONO_ROUTES', () => {
    expect(HONO_ROUTES).toContain(ApiRoute.AdminSupportMessages);
    expect(HONO_ROUTES).toContain(ApiRoute.TelegramWebhook);
  });

  describe('GET tin nhắn', () => {
    it('thiếu cookie → 401', async () => {
      const res = await app().request(ApiRoute.AdminSupportMessages);
      expect(res.status).toBe(401);
    });

    it('trả tin của đúng shop, no-store; truyền after để chỉ lấy tin mới', async () => {
      const res = await app().request(`${ApiRoute.AdminSupportMessages}?after=7`, { headers: COOKIE });
      expect(res.status).toBe(200);
      expect(res.headers.get('Cache-Control')).toBe('no-store');
      expect(await res.json()).toEqual({ enabled: true, feedback: null, messages: [message(1, 'merchant', 'Xin chào'), message(2, 'support', 'Chào shop')] });
      expect(listSupportMessages).toHaveBeenCalledWith(ORG_ID, 7);
    });

    it('chưa cấu hình Telegram → enabled false, không đọc DB', async () => {
      vi.stubEnv('TELEGRAM_BOT_TOKEN', '');
      const body = await (await app().request(ApiRoute.AdminSupportMessages, { headers: COOKIE })).json();
      expect(body).toEqual({ enabled: false, messages: [], feedback: null });
      expect(listSupportMessages).not.toHaveBeenCalled();
    });
  });

  describe('POST tin nhắn của shop', () => {
    const sentTexts = () => sendTelegramMessage.mock.calls.map(([input]) => input as { text: string; topicId?: number });

    it('shop nhắn lần đầu: tạo chủ đề mang tên shop · domain, giới thiệu shop, rồi gửi tin vào chủ đề', async () => {
      const res = await postMessage({ body: '  Cần hỗ trợ gắn block  ' });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ message: message(1, 'merchant', 'Cần hỗ trợ gắn block') });
      expect(createForumTopic).toHaveBeenCalledWith({ botToken: '123:abc', chatId: CHAT_ID, name: 'Shop Áo Đẹp · aodep.myharavan.com' });
      expect(saveTopicForOrg).toHaveBeenCalledWith(ORG_ID, 77);
      const [intro, body] = sentTexts();
      expect(intro?.topicId).toBe(77);
      expect(intro?.text).toContain(`Org: ${ORG_ID}`);
      expect(intro?.text).toContain('aodep.myharavan.com');
      expect(body).toMatchObject({ topicId: 77, text: 'Cần hỗ trợ gắn block' });
      expect(insertSupportMessage).toHaveBeenCalledWith({ orgId: ORG_ID, sender: 'merchant', body: 'Cần hỗ trợ gắn block', telegramMessageId: 555 });
    });

    it('shop đã có chủ đề: gửi thẳng vào chủ đề cũ, không tạo mới', async () => {
      findTopicIdByOrgId.mockResolvedValue(42);
      await postMessage({ body: 'Tin thứ hai' });
      expect(createForumTopic).not.toHaveBeenCalled();
      expect(sentTexts()).toEqual([expect.objectContaining({ topicId: 42, text: 'Tin thứ hai' })]);
    });

    it('chủ đề đã bị xoá trên Telegram: tạo chủ đề mới rồi gửi lại', async () => {
      findTopicIdByOrgId.mockResolvedValue(42);
      sendTelegramMessage.mockResolvedValueOnce({ ok: false, messageId: null, status: 400, topicMissing: true });
      const res = await postMessage({ body: 'Còn ai không?' });
      expect(res.status).toBe(200);
      expect(deleteTopicForOrg).toHaveBeenCalledWith(ORG_ID);
      expect(createForumTopic).toHaveBeenCalledTimes(1);
      expect(sentTexts().at(-1)).toMatchObject({ topicId: 77, text: 'Còn ai không?' });
    });

    it('hai tin đầu tiên gửi cùng lúc chỉ tạo một chủ đề', async () => {
      await Promise.all([postMessage({ body: 'một' }), postMessage({ body: 'hai' })]);
      expect(createForumTopic).toHaveBeenCalledTimes(1);
    });

    it('tin rỗng hoặc quá 2000 ký tự → 400, không gửi', async () => {
      expect((await postMessage({ body: '   ' })).status).toBe(400);
      expect((await postMessage({ body: 'a'.repeat(2001) })).status).toBe(400);
      expect(sendTelegramMessage).not.toHaveBeenCalled();
    });

    it('không tạo được chủ đề (bot chưa có quyền) → 503, không lưu', async () => {
      createForumTopic.mockResolvedValue({ ok: false, topicId: null, status: 400 });
      expect((await postMessage({ body: 'Xin chào' })).status).toBe(503);
      expect(insertSupportMessage).not.toHaveBeenCalled();
    });

    it('Telegram lỗi khi gửi → 503 và không lưu tin', async () => {
      findTopicIdByOrgId.mockResolvedValue(42);
      sendTelegramMessage.mockResolvedValue({ ok: false, messageId: null, status: 401, topicMissing: false });
      expect((await postMessage({ body: 'Xin chào' })).status).toBe(503);
      expect(insertSupportMessage).not.toHaveBeenCalled();
    });

    it('chưa cấu hình Telegram → 503', async () => {
      vi.stubEnv('TELEGRAM_CHAT_ID', '');
      expect((await postMessage({ body: 'Xin chào' })).status).toBe(503);
    });

    it('gửi quá nhanh → 429 rate_limited', async () => {
      findTopicIdByOrgId.mockResolvedValue(42);
      const target = createHonoApp();
      registerSupportRoutes(target, createRateLimiter({ limit: 1, windowMs: 60_000, maxKeys: 10 }));
      expect((await postMessage({ body: 'một' }, target)).status).toBe(200);
      const second = await postMessage({ body: 'hai' }, target);
      expect(second.status).toBe(429);
      expect(await second.json()).toMatchObject({ error: 'rate_limited' });
    });
  });

  describe('webhook Telegram', () => {
    const inTopic = (text: string, topicId = 77, chatId = Number(CHAT_ID)) => ({
      update_id: 1,
      message: { message_id: 900, message_thread_id: topicId, is_topic_message: true, chat: { id: chatId }, from: { is_bot: false }, text, reply_to_message: { message_id: topicId } },
    });
    const general = (text: string) => ({ update_id: 2, message: { message_id: 901, chat: { id: Number(CHAT_ID) }, text } });

    it('sai hoặc thiếu secret → 401, không xử lý', async () => {
      expect((await webhook(inTopic('hi'), 'sai')).status).toBe(401);
      expect((await webhook(inTopic('hi'), null)).status).toBe(401);
      expect(findOrgIdByTopicId).not.toHaveBeenCalled();
    });

    it('chưa cấu hình → 404', async () => {
      vi.stubEnv('TELEGRAM_WEBHOOK_SECRET', '');
      expect((await webhook(inTopic('hi'))).status).toBe(404);
    });

    it('gõ bình thường trong chủ đề của shop (không cần Reply) → lưu tin hỗ trợ cho đúng shop', async () => {
      findOrgIdByTopicId.mockResolvedValue(ORG_ID);
      const res = await webhook(inTopic('  Shop vào Cấu hình nhé  '));
      expect(res.status).toBe(200);
      expect(findOrgIdByTopicId).toHaveBeenCalledWith(77);
      expect(insertSupportMessage).toHaveBeenCalledWith({ orgId: ORG_ID, sender: 'support', body: 'Shop vào Cấu hình nhé', telegramMessageId: 900 });
    });

    it('nhắn ở chủ đề chung (General) → bot nhắc trả lời trong chủ đề của shop, không lưu', async () => {
      await webhook(general('xin chào'));
      expect(insertSupportMessage).not.toHaveBeenCalled();
      expect(sendTelegramMessage).toHaveBeenCalledWith(expect.objectContaining({ text: TELEGRAM_HINT.OutsideTopic, replyToMessageId: 901 }));
    });

    it('chủ đề không gắn với shop nào → bot báo ngay trong chủ đề đó, không lưu', async () => {
      await webhook(inTopic('ok', 12));
      expect(insertSupportMessage).not.toHaveBeenCalled();
      expect(sendTelegramMessage).toHaveBeenCalledWith(expect.objectContaining({ text: TELEGRAM_HINT.UnknownThread, topicId: 12 }));
    });

    it('vẫn hỗ trợ Reply vào tin cũ của shop (tin trước khi chuyển sang chủ đề)', async () => {
      findOrgIdByTelegramMessageId.mockResolvedValue(ORG_ID);
      await webhook({ update_id: 3, message: { message_id: 902, chat: { id: Number(CHAT_ID) }, text: 'trả lời', reply_to_message: { message_id: 555 } } });
      expect(findOrgIdByTelegramMessageId).toHaveBeenCalledWith(555);
      expect(insertSupportMessage).toHaveBeenCalledWith(expect.objectContaining({ orgId: ORG_ID, sender: 'support', body: 'trả lời' }));
    });

    it('tin từ nhóm khác, tin của bot, hoặc không có chữ → bỏ qua', async () => {
      await webhook(inTopic('lạ', 77, 999));
      await webhook({ update_id: 4, message: { message_id: 1, message_thread_id: 77, is_topic_message: true, chat: { id: Number(CHAT_ID) }, from: { is_bot: true }, text: 'bot' } });
      await webhook({ update_id: 5, message: { message_id: 2, chat: { id: Number(CHAT_ID) } } });
      expect(findOrgIdByTopicId).not.toHaveBeenCalled();
      expect(sendTelegramMessage).not.toHaveBeenCalled();
    });

    it('Telegram gửi lại cùng update (trùng id) → vẫn 200, không lỗi', async () => {
      findOrgIdByTopicId.mockResolvedValue(ORG_ID);
      insertSupportMessage.mockRejectedValue({ code: '23505' });
      expect((await webhook(inTopic('ok'))).status).toBe(200);
    });

    it('DB lỗi → 503 để Telegram gửi lại sau', async () => {
      findOrgIdByTopicId.mockRejectedValue(new Error('db down'));
      expect((await webhook(inTopic('ok'))).status).toBe(503);
    });
  });
});
