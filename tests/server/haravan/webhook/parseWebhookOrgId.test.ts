import { describe, expect, it } from 'vitest';
import type { Request } from 'express';
import { parseWebhookOrgIdFromRequest } from '@/server/haravan/webhook/parseWebhookOrgId.js';

function mockReq(partial: {
  body?: unknown;
  query?: Record<string, string>;
  headers?: Record<string, string>;
}): Request {
  const headers = partial.headers ?? {};
  return {
    body: partial.body,
    query: partial.query ?? {},
    get(name: string) {
      const key = Object.keys(headers).find((h) => h.toLowerCase() === name.toLowerCase());
      return key ? headers[key] : undefined;
    },
  } as Request;
}

describe('parseWebhookOrgIdFromRequest', () => {
  it('org_id trong body', () => {
    expect(parseWebhookOrgIdFromRequest(mockReq({ body: { org_id: '99' } }))).toBe('99');
    expect(parseWebhookOrgIdFromRequest(mockReq({ body: { orgid: 42 } }))).toBe('42');
  });

  it('org_id trong header', () => {
    expect(
      parseWebhookOrgIdFromRequest(mockReq({ body: {}, headers: { 'X-Org-Id': 'h1' } })),
    ).toBe('h1');
  });

  it('org_id trong query', () => {
    expect(parseWebhookOrgIdFromRequest(mockReq({ body: {}, query: { org_id: 'q7' } }))).toBe('q7');
  });

  it('nested shop', () => {
    expect(
      parseWebhookOrgIdFromRequest(mockReq({ body: { shop: { org_id: 'nested' } } })),
    ).toBe('nested');
  });

  it('body rỗng → null', () => {
    expect(parseWebhookOrgIdFromRequest(mockReq({ body: {} }))).toBeNull();
  });
});
