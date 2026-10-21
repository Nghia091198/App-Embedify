import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';

const {
  consumeOAuthStateMock,
  restoreWidgetDataIfDeletedMock,
  upsertHaravanSessionMock,
  subscribeWebhookMock,
  getShopDomainMock,
  getShopContactEmailMock,
  getHaravanOperatorEmailMock,
  purgeWidgetScriptTagsMock,
  createScriptTagMock,
} = vi.hoisted(() => ({
  consumeOAuthStateMock: vi.fn(),
  restoreWidgetDataIfDeletedMock: vi.fn(),
  upsertHaravanSessionMock: vi.fn(),
  subscribeWebhookMock: vi.fn(),
  getShopDomainMock: vi.fn(),
  getShopContactEmailMock: vi.fn(),
  getHaravanOperatorEmailMock: vi.fn(),
  purgeWidgetScriptTagsMock: vi.fn(),
  createScriptTagMock: vi.fn(),
}));

vi.mock('@/server/db/sessionStore.js', () => ({
  consumeOAuthState: consumeOAuthStateMock,
  restoreWidgetDataIfDeleted: restoreWidgetDataIfDeletedMock,
  upsertHaravanSession: upsertHaravanSessionMock,
}));

vi.mock('@/server/haravan/webhook/subscribeApi.js', () => ({
  subscribeWebhook: subscribeWebhookMock,
}));

vi.mock('@/server/haravan/services/shop.js', () => ({
  getShopDomain: getShopDomainMock,
  getShopContactEmail: getShopContactEmailMock,
  getHaravanOperatorEmail: getHaravanOperatorEmailMock,
}));

vi.mock('@/server/haravan/services/scriptTags.js', () => ({
  purgeWidgetScriptTags: purgeWidgetScriptTagsMock,
  createScriptTag: createScriptTagMock,
}));

import { HARAVAN_OAUTH_RETURN_COOKIE } from '@/server/haravan/auth/returnUrl.js';
import { callbackHandler } from '@/server/haravan/auth/routes.js';
import { SESSION_COOKIE, SESSION_COOKIE_MAX_AGE_MS } from '@/server/haravan/auth/config.js';

function makeJwt(payload: Record<string, unknown>): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `aaa.${body}.bbb`;
}

function makeReq(body: Record<string, unknown>, cookies?: Record<string, string>): Request {
  return { body, cookies, get: vi.fn(), protocol: 'https' } as unknown as Request;
}

function makeRes() {
  return { redirect: vi.fn(), cookie: vi.fn(), clearCookie: vi.fn(), headersSent: false } as unknown as Response;
}

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const TOKEN_ID_CLAIMS = { sub: 'u-1', orgid: 'org-1', orgname: 'Org 1', email: 'claim@example.com', nonce: 'nonce-1' };

async function flushAsync(): Promise<void> {
  await new Promise((r) => setTimeout(r, 0));
}

describe('callbackHandler', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
    vi.stubEnv('APP_ORIGIN', 'https://app.embedify.dev');
    vi.stubEnv('HARAVAN_CLIENT_ID', 'cid');
    vi.stubEnv('HARAVAN_CLIENT_SECRET', 'csecret');
    vi.stubEnv('HARAVAN_REDIRECT_URI', 'https://app.embedify.dev/api/auth/haravan/callback');

    upsertHaravanSessionMock.mockResolvedValue('sess-1');
    subscribeWebhookMock.mockResolvedValue(true);
    getShopDomainMock.mockResolvedValue('shop.example.com');
    getShopContactEmailMock.mockResolvedValue('shop@example.com');
    getHaravanOperatorEmailMock.mockResolvedValue('owner@example.com');
    restoreWidgetDataIfDeletedMock.mockResolvedValue(undefined);
    purgeWidgetScriptTagsMock.mockResolvedValue(1);
    createScriptTagMock.mockResolvedValue(true);
    consumeOAuthStateMock.mockResolvedValue('nonce-1');

    // Response thật (mỗi call 1 instance) vì httpClient đọc body qua res.text().
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () =>
        jsonResponse({
          access_token: 'atk',
          refresh_token: 'rtk',
          id_token: makeJwt(TOKEN_ID_CLAIMS),
          expires_in: 3600,
          scope: 'openid',
        }),
      ),
    );
  });

  it('rejects invalid OAuth state', async () => {
    consumeOAuthStateMock.mockResolvedValueOnce(null);
    const req = makeReq(
      { code: 'abc', state: 'bad-state', id_token: makeJwt({ nonce: 'nonce-x' }) },
      { [HARAVAN_OAUTH_RETURN_COOKIE]: 'product_id=1068004597&orgid=1' },
    );
    const res = makeRes();

    await callbackHandler(req, res);

    expect(res.redirect).toHaveBeenCalledWith(
      'https://app.embedify.dev?product_id=1068004597&orgid=1&auth_error=invalid_state',
    );
    expect(res.clearCookie).toHaveBeenCalledWith(HARAVAN_OAUTH_RETURN_COOKIE, expect.any(Object));
    expect(upsertHaravanSessionMock).not.toHaveBeenCalled();
    expect(subscribeWebhookMock).not.toHaveBeenCalled();
  });

  it('keeps oauth flow working when APP_ORIGIN is invalid (skip auto ScriptTag only)', async () => {
    vi.stubEnv('APP_ORIGIN', 'http://insecure.local');
    const req = makeReq({ code: 'abc', state: 'ok-state' });
    const res = makeRes();

    await callbackHandler(req, res);
    await flushAsync();

    expect(res.cookie).toHaveBeenCalledTimes(1);
    expect(res.redirect).toHaveBeenCalledWith('http://insecure.local');
    expect(subscribeWebhookMock).toHaveBeenCalledWith('atk');
    expect(purgeWidgetScriptTagsMock).not.toHaveBeenCalled();
    expect(createScriptTagMock).not.toHaveBeenCalled();
  });

  it('redirect về deep link sau OAuth thành công', async () => {
    const req = makeReq(
      { code: 'abc', state: 'ok-state' },
      { [HARAVAN_OAUTH_RETURN_COOKIE]: 'product_id=1068004597&orgid=1' },
    );
    const res = makeRes();

    await callbackHandler(req, res);
    await flushAsync();

    expect(res.redirect).toHaveBeenCalledWith('https://app.embedify.dev?product_id=1068004597&orgid=1');
    expect(res.clearCookie).toHaveBeenCalledWith(HARAVAN_OAUTH_RETURN_COOKIE, expect.any(Object));
  });

  it('installs script tag from trusted APP_ORIGIN', async () => {
    const req = makeReq({ code: 'abc', state: 'ok-state' });
    const res = makeRes();

    await callbackHandler(req, res);
    await flushAsync();

    expect(res.redirect).toHaveBeenCalledWith('https://app.embedify.dev');
    expect(subscribeWebhookMock).toHaveBeenCalledWith('atk');
    expect(purgeWidgetScriptTagsMock).toHaveBeenCalledWith('atk', 'https://app.embedify.dev');
    expect(createScriptTagMock).toHaveBeenCalledWith('atk', 'https://app.embedify.dev/widget-snippet.js');
  });

  it('cookie session sống 30 ngày (maxAge tính bằng mili giây)', async () => {
    const res = makeRes();
    await callbackHandler(makeReq({ code: 'abc', state: 'ok-state' }), res);
    expect(res.cookie).toHaveBeenCalledWith(
      SESSION_COOKIE,
      'sess-1',
      expect.objectContaining({ httpOnly: true, maxAge: SESSION_COOKIE_MAX_AGE_MS }),
    );
    expect(SESSION_COOKIE_MAX_AGE_MS).toBe(30 * 24 * 60 * 60 * 1000);
  });

  describe('bảo mật: danh tính chỉ lấy từ nguồn server-to-server', () => {
    it('token endpoint không có id_token → dùng /userinfo, KHÔNG dùng orgid giả trong form', async () => {
      (fetch as ReturnType<typeof vi.fn>).mockImplementation(async (url: string) =>
        String(url).includes('/connect/userinfo')
          ? jsonResponse({ sub: 'u-1', orgid: 'real-org', email: 'u@example.com' })
          : jsonResponse({ access_token: 'atk', expires_in: 3600 }),
      );
      const forged = makeJwt({ sub: 'u-1', orgid: 'victim-org', nonce: 'nonce-1' });
      const res = makeRes();

      await callbackHandler(makeReq({ code: 'abc', state: 'ok-state', id_token: forged }), res);

      expect(upsertHaravanSessionMock).toHaveBeenCalledWith(expect.objectContaining({ orgid: 'real-org' }));
      expect(upsertHaravanSessionMock).not.toHaveBeenCalledWith(expect.objectContaining({ orgid: 'victim-org' }));
    });

    it('sub trong form id_token khác sub từ Haravan → từ chối, không tạo session', async () => {
      const forged = makeJwt({ sub: 'attacker', orgid: 'org-1', nonce: 'nonce-1' });
      const res = makeRes();

      await callbackHandler(makeReq({ code: 'abc', state: 'ok-state', id_token: forged }), res);

      expect(upsertHaravanSessionMock).not.toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith('https://app.embedify.dev?auth_error=identity_mismatch');
    });

    it('nonce sai → từ chối', async () => {
      const res = makeRes();
      await callbackHandler(
        makeReq({ code: 'abc', state: 'ok-state', id_token: makeJwt({ sub: 'u-1', nonce: 'other' }) }),
        res,
      );
      expect(upsertHaravanSessionMock).not.toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith('https://app.embedify.dev?auth_error=nonce_mismatch');
    });

    it('không có id_token lẫn userinfo → từ chối', async () => {
      (fetch as ReturnType<typeof vi.fn>).mockImplementation(async (url: string) =>
        String(url).includes('/connect/userinfo')
          ? jsonResponse({ error: 'x' }, 401)
          : jsonResponse({ access_token: 'atk', expires_in: 3600 }),
      );
      const res = makeRes();
      await callbackHandler(makeReq({ code: 'abc' }), res);
      expect(upsertHaravanSessionMock).not.toHaveBeenCalled();
      expect(res.redirect).toHaveBeenCalledWith('https://app.embedify.dev?auth_error=no_id_token');
    });
  });

  it('lỗi DB bất ngờ (consumeOAuthState throw) → redirect callback_failed, không treo request', async () => {
    consumeOAuthStateMock.mockRejectedValueOnce(new Error('db down'));
    const res = makeRes();
    await callbackHandler(makeReq({ code: 'abc', state: 's' }), res);
    expect(res.redirect).toHaveBeenCalledWith('https://app.embedify.dev?auth_error=callback_failed');
  });
});
