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

vi.mock('@/server/lib/haravanApi.js', () => ({
  getShopDomain: getShopDomainMock,
  getShopContactEmail: getShopContactEmailMock,
  getHaravanOperatorEmail: getHaravanOperatorEmailMock,
  purgeWidgetScriptTags: purgeWidgetScriptTagsMock,
  createScriptTag: createScriptTagMock,
}));

import { HARAVAN_OAUTH_RETURN_COOKIE } from '@/server/lib/haravanOAuthReturn.js';
import { callbackHandler } from '@/server/haravan/oauth/callback.js';

function makeJwt(payload: Record<string, unknown>): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `aaa.${body}.bbb`;
}

function makeReq(
  body: Record<string, unknown>,
  cookies?: Record<string, string>,
): Request {
  return {
    body,
    cookies,
    get: vi.fn(),
    protocol: 'https',
  } as unknown as Request;
}

function makeRes() {
  const res = {
    redirect: vi.fn(),
    cookie: vi.fn(),
    clearCookie: vi.fn(),
  } as unknown as Response;
  return res;
}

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

    // Trả Response thật (mỗi call 1 instance) vì httpClient đọc body qua res.text().
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(
        async () =>
          new Response(
            JSON.stringify({
              access_token: 'atk',
              refresh_token: 'rtk',
              id_token: makeJwt({
                sub: 'u-1',
                orgid: 'org-1',
                orgname: 'Org 1',
                email: 'claim@example.com',
                nonce: 'nonce-1',
              }),
              expires_in: 3600,
              scope: 'openid',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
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
});
