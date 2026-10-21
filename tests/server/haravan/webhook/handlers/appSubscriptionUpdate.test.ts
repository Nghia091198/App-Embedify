import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Request } from 'express';

const mockUpsert = vi.fn().mockResolvedValue({ error: null });
const mockFrom = vi.fn().mockReturnValue({ upsert: mockUpsert });

vi.mock('@/server/lib/logger.js', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/server/db/client.js', () => ({
  getSupabaseAdmin: () => ({ from: mockFrom }),
}));

vi.mock('@/shared/lib/widgetDefaults.js', () => ({
  WIDGET_DEFAULTS: {
    BILLING_ENABLED: true,
    MAX_BLOCKS_PER_CONTENT: 3,
    MAX_PRODUCTS_PER_BLOCK: 12,
    SHOW_HIDDEN_PRODUCTS: false,
  },
}));

import { handleAppSubscriptionUpdate } from '@/server/haravan/webhook/handlers/appSubscriptionUpdate.js';

function makeReq(body: Record<string, unknown>, headers?: Record<string, string>): Request {
  const h = headers ?? {};
  return {
    body,
    query: {},
    get(name: string) {
      const key = Object.keys(h).find((k) => k.toLowerCase() === name.toLowerCase());
      return key ? h[key] : undefined;
    },
  } as Request;
}

describe('handleAppSubscriptionUpdate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFrom.mockReturnValue({ upsert: mockUpsert });
  });

  it('missing org_id → không upsert', async () => {
    await handleAppSubscriptionUpdate(makeReq({ status: 'active' }));
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it('status=active → upsert với paid_at và expires_at', async () => {
    await handleAppSubscriptionUpdate(
      makeReq({
        org_id: '200000883969',
        id: 'charge_123',
        status: 'active',
        name: 'Pro Plan',
        price: 199000,
        expired_at: '2026-06-01T00:00:00Z',
      }),
    );
    expect(mockUpsert).toHaveBeenCalledOnce();
    const upsertArg = mockUpsert.mock.calls[0][0] as Record<string, unknown>;
    expect(upsertArg.org_id).toBe('200000883969');
    expect(upsertArg.status).toBe('active');
    expect(upsertArg.paid_at).not.toBeNull();
    expect(upsertArg.expires_at).toBe('2026-06-01T00:00:00.000Z');
    expect(upsertArg.haravan_charge_id).toBe('charge_123');
  });

  it('status=cancelled → upsert với paid_at=null', async () => {
    await handleAppSubscriptionUpdate(makeReq({ org_id: '999', status: 'cancelled', name: 'Pro' }));
    const upsertArg = mockUpsert.mock.calls[0][0] as Record<string, unknown>;
    expect(upsertArg.status).toBe('cancelled');
    expect(upsertArg.paid_at).toBeNull();
  });

  it('status=expired → upsert với paid_at=null', async () => {
    await handleAppSubscriptionUpdate(makeReq({ org_id: '999', status: 'expired', name: 'Pro' }));
    const upsertArg = mockUpsert.mock.calls[0][0] as Record<string, unknown>;
    expect(upsertArg.status).toBe('expired');
    expect(upsertArg.paid_at).toBeNull();
  });

  it('nested payload (app_subscription) → parse đúng', async () => {
    await handleAppSubscriptionUpdate(
      makeReq({
        org_id: '111',
        app_subscription: {
          id: 'sub_456',
          status: 'active',
          name: 'Basic',
          price: 99000,
          expired_at: '2026-07-01T00:00:00Z',
        },
      }),
    );
    const upsertArg = mockUpsert.mock.calls[0][0] as Record<string, unknown>;
    expect(upsertArg.status).toBe('active');
    expect(upsertArg.haravan_charge_id).toBe('sub_456');
  });

  it('đọc org_id từ X-Haravan-Org-Id (đúng format docs)', async () => {
    await handleAppSubscriptionUpdate(
      makeReq(
        {
          id: '6141d6266e269fed5b515c89',
          status: 'active',
          name: 'Promotion Bar',
          price: 1200000,
        },
        { 'X-Haravan-Org-Id': '1000114691' },
      ),
    );
    const upsertArg = mockUpsert.mock.calls[0][0] as Record<string, unknown>;
    expect(upsertArg.org_id).toBe('1000114691');
    expect(upsertArg.haravan_charge_id).toBe('6141d6266e269fed5b515c89');
  });

  it('status=canceled (docs) được normalize thành cancelled', async () => {
    await handleAppSubscriptionUpdate(makeReq({ org_id: '999', status: 'canceled', name: 'Pro' }));
    const upsertArg = mockUpsert.mock.calls[0][0] as Record<string, unknown>;
    expect(upsertArg.status).toBe('cancelled');
    expect(upsertArg.paid_at).toBeNull();
  });

  it('fallback charge id từ X-Haravan-Subscription-Id khi body thiếu id', async () => {
    await handleAppSubscriptionUpdate(
      makeReq(
        { org_id: '888', status: 'active', name: 'Pro' },
        { 'X-Haravan-Subscription-Id': 'sub-header-1' },
      ),
    );
    const upsertArg = mockUpsert.mock.calls[0][0] as Record<string, unknown>;
    expect(upsertArg.haravan_charge_id).toBe('sub-header-1');
  });
});

describe('handleAppSubscriptionUpdate billing disabled', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('BILLING_ENABLED=false → không upsert', async () => {
    vi.resetModules();
    vi.doMock('@/shared/lib/widgetDefaults.js', () => ({
      WIDGET_DEFAULTS: {
        BILLING_ENABLED: false,
        MAX_BLOCKS_PER_CONTENT: 3,
        MAX_PRODUCTS_PER_BLOCK: 12,
        SHOW_HIDDEN_PRODUCTS: false,
      },
    }));
    vi.doMock('@/server/db/client.js', () => ({
      getSupabaseAdmin: () => ({ from: mockFrom }),
    }));
    vi.doMock('@/server/lib/logger.js', () => ({
      logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
    }));

    const { handleAppSubscriptionUpdate: handler } = await import('@/server/haravan/webhook/handlers/appSubscriptionUpdate.js');
    await handler(makeReq({ org_id: '123', status: 'active', name: 'Pro' }));
    expect(mockUpsert).not.toHaveBeenCalled();
  });
});
