// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, onOrgMismatch, onUnauthorized, setApiOrgContext } from '@/client/lib/apiClient';

describe('apiClient — gửi kèm shop đang hiển thị', () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'debug').mockImplementation(() => {});
  });
  afterEach(() => {
    setApiOrgContext(null);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const sentHeaders = (call = 0) => (fetchMock.mock.calls[call]?.[1] as RequestInit).headers as Record<string, string>;

  it('đã biết shop thì mọi request gửi header x-embedify-org; chưa biết thì không gửi', async () => {
    fetchMock.mockImplementation(async () => new Response('{}', { status: 200 }));
    await apiRequest('/api/a', { dedupe: false });
    expect(sentHeaders(0)['x-embedify-org']).toBeUndefined();
    setApiOrgContext('200000883969');
    await apiRequest('/api/a', { dedupe: false });
    expect(sentHeaders(1)['x-embedify-org']).toBe('200000883969');
  });

  it('409 org_mismatch phát sự kiện riêng, không coi là hết phiên', async () => {
    fetchMock.mockResolvedValue(new Response('{"error":"org_mismatch"}', { status: 409 }));
    const mismatch = vi.fn();
    const unauthorized = vi.fn();
    const offMismatch = onOrgMismatch(mismatch);
    const offUnauthorized = onUnauthorized(unauthorized);
    await apiRequest('/api/blocks', { method: 'POST', json: {} });
    expect(mismatch).toHaveBeenCalledWith('/api/blocks');
    expect(unauthorized).not.toHaveBeenCalled();
    offMismatch();
    offUnauthorized();
  });

  it('409 vì lý do khác không phát sự kiện đổi shop', async () => {
    fetchMock.mockResolvedValue(new Response('{"error":"conflict"}', { status: 409 }));
    const mismatch = vi.fn();
    const off = onOrgMismatch(mismatch);
    await apiRequest('/api/x', { method: 'POST', json: {} });
    expect(mismatch).not.toHaveBeenCalled();
    off();
  });
});
