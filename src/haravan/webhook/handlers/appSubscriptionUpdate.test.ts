import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Request } from 'express';

const mockUpsert = vi.fn().mockResolvedValue({ error: null });
const mockFrom = vi.fn().mockReturnValue({ upsert: mockUpsert });

vi.mock('../../../lib/logger.js', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('../../../db/client.js', () => ({
  getSupabaseAdmin: () => ({ from: mockFrom }),
}));

vi.mock('../../../lib/widgetDefaults.js', () => ({
  WIDGET_DEFAULTS: {
    BILLING_ENABLED: true,
    MAX_BLOCKS_PER_CONTENT: 3,
    MAX_PRODUCTS_PER_BLOCK: 12,
    SHOW_HIDDEN_PRODUCTS: false,
  },
}));

import { handleAppSubscriptionUpdate } from './appSubscriptionUpdate.js';

function makeReq(body: Record<string, unknown>): Request {
  return { body } as Request;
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
});

describe('handleAppSubscriptionUpdate billing disabled', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('BILLING_ENABLED=false → không upsert', async () => {
    vi.resetModules();
    vi.doMock('../../../lib/widgetDefaults.js', () => ({
      WIDGET_DEFAULTS: {
        BILLING_ENABLED: false,
        MAX_BLOCKS_PER_CONTENT: 3,
        MAX_PRODUCTS_PER_BLOCK: 12,
        SHOW_HIDDEN_PRODUCTS: false,
      },
    }));
    vi.doMock('../../../db/client.js', () => ({
      getSupabaseAdmin: () => ({ from: mockFrom }),
    }));
    vi.doMock('../../../lib/logger.js', () => ({
      logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
    }));

    const { handleAppSubscriptionUpdate: handler } = await import('./appSubscriptionUpdate.js');
    await handler(makeReq({ org_id: '123', status: 'active', name: 'Pro' }));
    expect(mockUpsert).not.toHaveBeenCalled();
  });
});
