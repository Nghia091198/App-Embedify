import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getHaravanSessionById, updateSessionTokens, refreshTokens } = vi.hoisted(() => ({
  getHaravanSessionById: vi.fn(),
  updateSessionTokens: vi.fn(),
  refreshTokens: vi.fn(),
}));

vi.mock('@/server/db/sessionStore.js', () => ({ getHaravanSessionById, updateSessionTokens }));
vi.mock('@/server/haravan/auth/oauth.js', () => ({ refreshTokens }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { refreshIfExpiring } from '@/server/haravan/auth/session';
import { createHonoApp } from '@/server/hono/createApp';
import { getShopSession, requireSession } from '@/server/hono/middleware/session';

const REFRESH_DELAY_MS = 30;

function expiringRow(id: string) {
  return {
    id,
    user_sub: 'user-1',
    user_email: null,
    user_name: null,
    orgid: '200000883969',
    orgname: 'Shop',
    access_token: 'old-access',
    id_token: null,
    refresh_token: 'old-refresh',
    token_expires_at: new Date(Date.now() + 60 * 1000).toISOString(),
    scope: null,
    shop_info: null,
  };
}

function buildApp() {
  const app = createHonoApp();
  app.use('/api/secure', requireSession());
  app.get('/api/secure', (c) => c.json({ token: getShopSession(c)?.token ?? null }));
  return app;
}

const request = (app: ReturnType<typeof buildApp>, sid: string) =>
  app.request('/api/secure', { headers: { Cookie: `wg_sid=${sid}` } });

describe('requireSession — làm mới token', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateSessionTokens.mockResolvedValue(undefined);
    refreshTokens.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, REFRESH_DELAY_MS));
      return { access_token: 'new-access', refresh_token: 'new-refresh', expires_in: 3600 };
    });
  });

  it('2 request đồng thời với token sắp hết hạn chỉ gọi refreshTokens MỘT lần', async () => {
    getHaravanSessionById.mockResolvedValue(expiringRow('sess-concurrent'));
    const app = buildApp();

    const [first, second] = await Promise.all([request(app, 'sess-concurrent'), request(app, 'sess-concurrent')]);

    expect(refreshTokens).toHaveBeenCalledTimes(1);
    expect(refreshTokens).toHaveBeenCalledWith('old-refresh');
    expect(updateSessionTokens).toHaveBeenCalledTimes(1);
    expect(await first.json()).toEqual({ token: 'new-access' });
    expect(await second.json()).toEqual({ token: 'new-access' });
  });

  it('Hono và Express dùng chung một Map gộp refresh', async () => {
    const row = expiringRow('sess-shared');
    getHaravanSessionById.mockResolvedValue(row);

    const [honoRes, expressRow] = await Promise.all([request(buildApp(), 'sess-shared'), refreshIfExpiring(row)]);

    expect(refreshTokens).toHaveBeenCalledTimes(1);
    expect(expressRow.access_token).toBe('new-access');
    expect(await honoRes.json()).toEqual({ token: 'new-access' });
  });

  it('sau khi refresh xong, lần sau (token đã mới) không refresh nữa', async () => {
    getHaravanSessionById.mockResolvedValue({
      ...expiringRow('sess-fresh'),
      token_expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    });
    await request(buildApp(), 'sess-fresh');
    expect(refreshTokens).not.toHaveBeenCalled();
  });

  it('refresh trả null → giữ token cũ, request vẫn thành công', async () => {
    refreshTokens.mockResolvedValue(null);
    getHaravanSessionById.mockResolvedValue(expiringRow('sess-null'));
    const res = await request(buildApp(), 'sess-null');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ token: 'old-access' });
    expect(updateSessionTokens).not.toHaveBeenCalled();
  });

  it('refresh ném lỗi → vẫn dùng token cũ', async () => {
    refreshTokens.mockRejectedValue(new Error('network'));
    getHaravanSessionById.mockResolvedValue(expiringRow('sess-throw'));
    const res = await request(buildApp(), 'sess-throw');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ token: 'old-access' });
  });
});

describe('requireSession — org client đang hiển thị khác shop của session', () => {
  const freshRow = () => ({
    ...expiringRow('sess-org'),
    token_expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  });
  const requestWithOrg = (org: string) =>
    buildApp().request('/api/secure', { headers: { Cookie: 'wg_sid=sess-org', 'x-embedify-org': org } });

  beforeEach(() => {
    vi.clearAllMocks();
    getHaravanSessionById.mockResolvedValue(freshRow());
  });

  it('tab khác đã đổi sang shop khác: từ chối 409 org_mismatch, không chạy handler', async () => {
    const res = await requestWithOrg('1000409857');
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: 'org_mismatch' });
  });

  it('cùng shop thì cho qua', async () => {
    const res = await requestWithOrg('200000883969');
    expect(res.status).toBe(200);
  });

  it('không gửi header (vd. lần gọi /api/auth/me đầu tiên) thì cho qua', async () => {
    const res = await buildApp().request('/api/secure', { headers: { Cookie: 'wg_sid=sess-org' } });
    expect(res.status).toBe(200);
  });
});
