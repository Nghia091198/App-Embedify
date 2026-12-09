import type { Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { API_ERROR_STATUS, ApiErrorCode } from '@/shared/constants/apiErrors';
import { sendError } from '@/server/lib/http/sendError';

function makeRes() {
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  return res;
}

describe('ApiErrorCode', () => {
  it('mọi mã đều có HTTP status lỗi (4xx/5xx)', () => {
    for (const code of Object.values(ApiErrorCode)) {
      expect(API_ERROR_STATUS[code]).toBeGreaterThanOrEqual(400);
      expect(API_ERROR_STATUS[code]).toBeLessThan(600);
    }
  });

  it('giá trị mã không đổi (client hiển thị / log nguyên văn — đổi = đổi hợp đồng API)', () => {
    expect(Object.values(ApiErrorCode).sort()).toEqual(
      [
        'app_origin_missing',
        'bad_params',
        'blog_id_required',
        'internal_error',
        'invalid_body',
        'missing_ids',
        'missing_params',
        'missing_variant_id',
        'no_org',
        'not_found',
        'org_mismatch',
        'proxy_failed',
        'rate_limited',
        'service_unavailable',
        'session_error',
        'payload_too_large',
        'plan_locked',
        'shop_domain_not_found',
        'too_many_blocks',
        'too_many_products',
        'unauthorized',
      ].sort(),
    );
  });
});

describe('sendError', () => {
  it('trả status gắn với mã + body { error }', () => {
    const res = makeRes();
    sendError(res as unknown as Response, ApiErrorCode.NoOrg);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ error: 'no_org' });
  });

  it('gộp thêm field extra', () => {
    const res = makeRes();
    sendError(res as unknown as Response, ApiErrorCode.ProxyFailed, { message: 'timeout' });
    expect(res.status).toHaveBeenCalledWith(502);
    expect(res.json).toHaveBeenCalledWith({ error: 'proxy_failed', message: 'timeout' });
  });
});
