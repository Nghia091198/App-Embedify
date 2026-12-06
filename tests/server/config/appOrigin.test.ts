import type { Request } from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseTrustedAppOrigin, resolveAppOrigin, resolveAppOriginFrom } from '@/server/config/appOrigin.js';

describe('parseTrustedAppOrigin', () => {
  it('accepts valid https origin and strips path/query/hash', () => {
    expect(parseTrustedAppOrigin('https://app.example.com/some/path?x=1#top')).toBe(
      'https://app.example.com',
    );
  });

  it('rejects non-https origins', () => {
    expect(parseTrustedAppOrigin('http://app.example.com')).toBeNull();
  });

  it('rejects malformed values and empty input', () => {
    expect(parseTrustedAppOrigin('not-a-url')).toBeNull();
    expect(parseTrustedAppOrigin('')).toBeNull();
    expect(parseTrustedAppOrigin(undefined)).toBeNull();
  });

  it('rejects origin with credentials', () => {
    expect(parseTrustedAppOrigin('https://user:pass@app.example.com')).toBeNull();
  });
});

describe('resolveAppOriginFrom', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('APP_ORIGIN luôn được ưu tiên, bỏ dấu / cuối, kể cả khi request có host', () => {
    vi.stubEnv('APP_ORIGIN', 'https://app.example.com/');
    expect(
      resolveAppOriginFrom({ host: 'other.test', forwardedHost: 'proxy.test', forwardedProto: 'https', protocol: 'http' }),
    ).toEqual({ origin: 'https://app.example.com', source: 'env' });
  });

  it('APP_ORIGIN chỉ có khoảng trắng thì coi như chưa đặt', () => {
    vi.stubEnv('APP_ORIGIN', '   ');
    expect(resolveAppOriginFrom({ host: 'h.test', protocol: 'http' })).toEqual({ origin: 'http://h.test', source: 'request' });
  });

  it('chưa có APP_ORIGIN: lấy x-forwarded-host (phần tử đầu, bỏ khoảng trắng) và x-forwarded-proto', () => {
    vi.stubEnv('APP_ORIGIN', '');
    expect(
      resolveAppOriginFrom({ host: 'internal:8090', forwardedHost: ' app.example.com , proxy.internal', forwardedProto: 'https', protocol: 'http' }),
    ).toEqual({ origin: 'https://app.example.com', source: 'request' });
  });

  it('x-forwarded-proto lấy phần tử đầu; giá trị lạ thì dùng giao thức của kết nối', () => {
    vi.stubEnv('APP_ORIGIN', '');
    expect(resolveAppOriginFrom({ host: 'h.test', forwardedProto: 'https, http', protocol: 'http' }).origin).toBe('https://h.test');
    expect(resolveAppOriginFrom({ host: 'h.test', forwardedProto: 'ftp', protocol: 'https' }).origin).toBe('https://h.test');
    expect(resolveAppOriginFrom({ host: 'h.test', forwardedProto: '', protocol: 'http' }).origin).toBe('http://h.test');
  });

  it('không có x-forwarded-host thì dùng host', () => {
    vi.stubEnv('APP_ORIGIN', '');
    expect(resolveAppOriginFrom({ host: 'h.test:3000', protocol: 'http' })).toEqual({
      origin: 'http://h.test:3000',
      source: 'request',
    });
    expect(resolveAppOriginFrom({ host: 'h.test', forwardedHost: '', protocol: 'https' }).origin).toBe('https://h.test');
  });

  it('không có gì thì trả rỗng, source none', () => {
    vi.stubEnv('APP_ORIGIN', '');
    expect(resolveAppOriginFrom({ protocol: 'http' })).toEqual({ origin: '', source: 'none' });
    expect(resolveAppOriginFrom({ host: '', forwardedHost: ' , x', protocol: 'https' })).toEqual({ origin: '', source: 'none' });
  });
});

describe('resolveAppOrigin (Express) — hành vi cài snippet không đổi', () => {
  afterEach(() => vi.unstubAllEnvs());

  function fakeRequest(headers: Record<string, string>, protocol = 'http'): Request {
    return { protocol, get: (name: string) => headers[name.toLowerCase()] } as unknown as Request;
  }

  it('đọc đúng các header và protocol của request Express', () => {
    vi.stubEnv('APP_ORIGIN', '');
    expect(
      resolveAppOrigin(fakeRequest({ host: 'internal:8090', 'x-forwarded-host': 'app.example.com', 'x-forwarded-proto': 'https' })),
    ).toEqual({ origin: 'https://app.example.com', source: 'request' });
    expect(resolveAppOrigin(fakeRequest({ host: 'h.test' }, 'https'))).toEqual({ origin: 'https://h.test', source: 'request' });
    expect(resolveAppOrigin(fakeRequest({}))).toEqual({ origin: '', source: 'none' });
  });

  it('APP_ORIGIN vẫn thắng', () => {
    vi.stubEnv('APP_ORIGIN', 'https://app.example.com');
    expect(resolveAppOrigin(fakeRequest({ host: 'h.test' }))).toEqual({ origin: 'https://app.example.com', source: 'env' });
  });
});