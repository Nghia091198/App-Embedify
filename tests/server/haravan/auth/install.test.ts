import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';

const { saveOAuthStateMock } = vi.hoisted(() => ({
  saveOAuthStateMock: vi.fn(),
}));

vi.mock('@/server/db/sessionStore.js', () => ({
  saveOAuthState: saveOAuthStateMock,
}));

import { HARAVAN_OAUTH_RETURN_COOKIE } from '@/server/haravan/auth/returnUrl.js';
import { installHandler } from '@/server/haravan/auth/routes.js';

function makeRes() {
  return {
    redirect: vi.fn(),
    cookie: vi.fn(),
    status: vi.fn().mockReturnThis(),
    type: vi.fn().mockReturnThis(),
    send: vi.fn(),
  } as unknown as Response;
}

describe('installHandler', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
    vi.stubEnv('HARAVAN_CLIENT_ID', 'cid');
    vi.stubEnv('HARAVAN_REDIRECT_URI', 'https://app.embedify.dev/api/auth/haravan/callback');
    saveOAuthStateMock.mockResolvedValue(undefined);
  });

  it('lưu cookie return search khi mở app từ link sản phẩm', async () => {
    const req = {
      query: {
        product_id: '1068004597',
        orgid: '200000883969',
        locale: 'vi',
      },
    } as unknown as Request;
    const res = makeRes();

    await installHandler(req, res);

    expect(res.cookie).toHaveBeenCalledWith(
      HARAVAN_OAUTH_RETURN_COOKIE,
      'product_id=1068004597&orgid=200000883969&locale=vi',
      expect.objectContaining({ httpOnly: true, path: '/' }),
    );
    expect(res.redirect).toHaveBeenCalledTimes(1);
    const target = String((res.redirect as ReturnType<typeof vi.fn>).mock.calls[0][0]);
    expect(target).toContain('https://accounts.haravan.com/connect/authorize');
    expect(target).toContain('orgid=200000883969');
  });

  it('không set cookie khi không có deep link', async () => {
    const req = { query: {} } as unknown as Request;
    const res = makeRes();

    await installHandler(req, res);

    expect(res.cookie).not.toHaveBeenCalled();
    expect(res.redirect).toHaveBeenCalledTimes(1);
  });

  it('thiếu ENV → 500 nêu tên biến, không lưu state', async () => {
    vi.stubEnv('HARAVAN_CLIENT_ID', '');
    const res = makeRes();

    await installHandler({ query: {} } as unknown as Request, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.send).toHaveBeenCalledWith('Missing HARAVAN_CLIENT_ID');
    expect(saveOAuthStateMock).not.toHaveBeenCalled();
  });
});
