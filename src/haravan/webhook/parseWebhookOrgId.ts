import type { Request } from 'express';

export function coerceOrgId(v: unknown): string | null {
  if (typeof v === 'string' && v.trim()) return v.trim();
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return null;
}

function parseOrgIdFromObject(body: unknown): string | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;

  const direct =
    coerceOrgId(b.org_id) ??
    coerceOrgId(b.orgid) ??
    coerceOrgId(b.organization_id) ??
    coerceOrgId(b.shop_org_id) ??
    coerceOrgId(b.store_id) ??
    coerceOrgId(b.shop_id);
  if (direct) return direct;

  for (const key of ['shop', 'org', 'data', 'payload', 'detail', 'context'] as const) {
    const nested = b[key];
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      const o = nested as Record<string, unknown>;
      const fromNested =
        coerceOrgId(o.org_id) ??
        coerceOrgId(o.orgid) ??
        coerceOrgId(o.organization_id) ??
        coerceOrgId(o.id) ??
        coerceOrgId(o.store_id) ??
        coerceOrgId(o.shop_id);
      if (fromNested) return fromNested;
    }
  }

  return null;
}

function parseOrgIdFromQuery(req: Request): string | null {
  const q = req.query;
  return (
    coerceOrgId(q.org_id) ??
    coerceOrgId(q.orgid) ??
    coerceOrgId(q.organization_id) ??
    coerceOrgId(q.shop_org_id)
  );
}

function parseOrgIdFromHeaders(req: Request): string | null {
  const names = [
    'x-org-id',
    'x-orgid',
    'org-id',
    'orgid',
    'x-haravan-org-id',
    'x-haravan-orgid',
    'x-haravan-shop-id',
  ];
  for (const name of names) {
    const v = coerceOrgId(req.get(name));
    if (v) return v;
  }
  return null;
}

/** org_id trong body JSON, query, hoặc header (Haravan / proxy). */
export function parseWebhookOrgIdFromRequest(req: Request): string | null {
  const fromHeader = parseOrgIdFromHeaders(req);
  if (fromHeader) return fromHeader;

  const fromQuery = parseOrgIdFromQuery(req);
  if (fromQuery) return fromQuery;

  const raw = req.body;
  if (typeof raw === 'string') {
    try {
      return parseOrgIdFromObject(JSON.parse(raw) as unknown);
    } catch {
      return null;
    }
  }
  return parseOrgIdFromObject(raw);
}

export function webhookBodyDebugKeys(req: Request): string {
  const body = req.body;
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    return Object.keys(body as Record<string, unknown>).join(',');
  }
  return typeof body;
}
