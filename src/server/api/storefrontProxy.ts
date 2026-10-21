import type { Request, Response } from 'express';
import { getHaravanSessionById, getHaravanSessionByOrgId } from '../db/sessionStore.js';
import { SESSION_COOKIE } from '../haravan/auth/config.js';
import { getShopDomain } from '../haravan/services/shop.js';
import { httpRequest, parseJson } from '../lib/http/httpClient.js';
import { logger } from '../lib/logger.js';
import { sendError } from '../lib/http/sendError.js';
import { ApiErrorCode } from '../../shared/constants/apiErrors.js';

/**
 * Lấy shop_domain từ session row (ưu tiên shop_info.shop_domain, fallback gọi /com/shop.json).
 */
async function resolveShopDomain(session: { access_token: string; shop_info: unknown }): Promise<string | null> {
  if (session.shop_info && typeof session.shop_info === 'object' && !Array.isArray(session.shop_info)) {
    const info = session.shop_info as Record<string, unknown>;
    if (typeof info.shop_domain === 'string' && info.shop_domain.trim()) {
      return info.shop_domain.trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
    }
  }
  return getShopDomain(session.access_token).catch(() => null);
}

/**
 * Proxy POST /cart/add.js từ iframe (app domain) → app server → Haravan storefront.
 * iframe không gọi trực tiếp được vì cross-origin (app domain ≠ storefront domain).
 *
 * Body: { variantId: string, quantity?: number }
 * Query: ?org_id=<orgid> (fallback khi không có cookie session)
 *
 * QUAN TRỌNG: Cart phía Haravan storefront thuộc shopper (cookie storefront), nhưng request
 * này đi từ server app → Haravan: KHÔNG mang được cookie shopper.
 * → /cart/add.js trả về JSON OK nhưng KHÔNG add vào giỏ thật của shopper.
 *
 * Giải pháp thực tế: response trả lại cho iframe, iframe gửi tiếp postMessage `wg-cart-updated`
 * → snippet trên page parent dùng cookie shopper sẽ làm refresh /cart.js để cập nhật count.
 *
 * Lưu ý: muốn add đúng cookie shopper, phải redirect / gọi trực tiếp từ TOP frame qua
 * snippet. Endpoint này dùng để verify variant tồn tại + lấy thông tin item.
 */
export async function storefrontCartAddProxy(req: Request, res: Response): Promise<void> {
  res.setHeader('Access-Control-Allow-Origin', '*');

  const body = (req.body ?? {}) as { variantId?: string | number; quantity?: number };
  const variantId = body.variantId == null ? '' : String(body.variantId).trim();
  const quantity = Math.max(1, Number(body.quantity) || 1);
  if (!variantId) {
    sendError(res, ApiErrorCode.MissingVariantId);
    return;
  }

  const sid = req.cookies?.[SESSION_COOKIE] as string | undefined;
  const orgIdFromQuery = String(req.query.org_id ?? '').trim();

  let session: { access_token: string; shop_info: unknown } | null = null;
  if (sid) {
    try {
      const row = await getHaravanSessionById(sid);
      if (row?.access_token) session = { access_token: row.access_token, shop_info: row.shop_info };
    } catch { /* ignore */ }
  }
  if (!session && orgIdFromQuery) {
    try {
      const row = await getHaravanSessionByOrgId(orgIdFromQuery);
      if (row?.access_token) session = { access_token: row.access_token, shop_info: row.shop_info };
    } catch { /* ignore */ }
  }

  if (!session) {
    sendError(res, ApiErrorCode.Unauthorized);
    return;
  }

  const shopDomain = await resolveShopDomain(session);
  if (!shopDomain) {
    sendError(res, ApiErrorCode.ShopDomainNotFound);
    return;
  }

  const formBody = `id=${encodeURIComponent(variantId)}&quantity=${encodeURIComponent(quantity)}`;

  // POST cart/add không idempotent → httpClient chỉ retry khi 429.
  const storeRes = await httpRequest(`https://${shopDomain}/cart/add.js`, {
    service: 'storefront',
    method: 'POST',
    timeoutMs: 10_000,
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest',
      Accept: 'application/json, text/javascript, */*; q=0.01',
    },
    body: formBody,
  });

  if (storeRes.status === 0) {
    logger.error('storefront cart-add failed', { shop_domain: shopDomain, error: storeRes.error });
    sendError(res, ApiErrorCode.ProxyFailed, { message: storeRes.error ?? 'network' });
    return;
  }

  const ct = storeRes.headers?.get('content-type') || '';
  const payload: unknown = ct.includes('json') ? (parseJson<unknown>(storeRes) ?? storeRes.rawText) : storeRes.rawText;

  res.setHeader('Content-Type', 'application/json');
  if (!storeRes.ok) {
    res.status(storeRes.status).json({ error: 'store_error', status: storeRes.status, detail: payload });
    return;
  }

  res.status(200).json({ ok: true, item: payload, shop_domain: shopDomain });
}
