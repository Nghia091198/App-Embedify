import { getHaravanSessionById, getHaravanSessionByOrgId } from '../db/sessionStore.js';
import { getShopDomain } from '../haravan/services/shop.js';
import { httpRequest, parseJson } from '../lib/http/httpClient.js';
import { logger } from '../lib/logger.js';

/**
 * Proxy POST /cart/add.js từ iframe (app domain) → app server → Haravan storefront.
 * iframe không gọi trực tiếp được vì cross-origin (app domain ≠ storefront domain).
 *
 * QUAN TRỌNG: request đi từ server app → Haravan nên KHÔNG mang cookie của shopper → /cart/add.js trả OK
 * nhưng KHÔNG thêm vào giỏ thật. Giỏ thật do snippet trên trang (cookie shopper) xử lý qua postMessage;
 * endpoint này chỉ để xác nhận variant tồn tại + lấy thông tin dòng hàng.
 * Không phụ thuộc framework: route lo request/response.
 */

const CART_ADD_TIMEOUT_MS = 10_000;

interface ShopAccess {
  access_token: string;
  shop_info: unknown;
}

/** shop_domain từ session (ưu tiên shop_info lưu lúc OAuth, không có thì hỏi /com/shop.json). */
async function resolveShopDomain(session: ShopAccess): Promise<string | null> {
  if (session.shop_info && typeof session.shop_info === 'object' && !Array.isArray(session.shop_info)) {
    const info = session.shop_info as Record<string, unknown>;
    if (typeof info.shop_domain === 'string' && info.shop_domain.trim()) {
      return info.shop_domain.trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
    }
  }
  return getShopDomain(session.access_token).catch(() => null);
}

/** Session theo cookie trước, không có thì theo org_id (iframe thường không gửi được cookie). */
async function findShopAccess(sessionId: string | undefined, orgId: string | undefined): Promise<ShopAccess | null> {
  const bySession = sessionId ? await getHaravanSessionById(sessionId).catch(() => null) : null;
  if (bySession?.access_token) return { access_token: bySession.access_token, shop_info: bySession.shop_info };
  const byOrg = orgId ? await getHaravanSessionByOrgId(orgId).catch(() => null) : null;
  if (byOrg?.access_token) return { access_token: byOrg.access_token, shop_info: byOrg.shop_info };
  return null;
}

export interface CartAddInput {
  variantId: string;
  quantity: number;
  sessionId?: string;
  orgId?: string;
}

export type CartAddResult =
  | { kind: 'ok'; item: unknown; shopDomain: string }
  | { kind: 'unauthorized' }
  | { kind: 'shop_domain_not_found' }
  | { kind: 'proxy_failed'; message: string }
  | { kind: 'store_error'; status: number; detail: unknown };

export async function addToStorefrontCart(input: CartAddInput): Promise<CartAddResult> {
  const access = await findShopAccess(input.sessionId, input.orgId);
  if (!access) return { kind: 'unauthorized' };

  const shopDomain = await resolveShopDomain(access);
  if (!shopDomain) return { kind: 'shop_domain_not_found' };

  // POST cart/add không idempotent → httpClient chỉ retry khi 429.
  const storeRes = await httpRequest(`https://${shopDomain}/cart/add.js`, {
    service: 'storefront',
    method: 'POST',
    timeoutMs: CART_ADD_TIMEOUT_MS,
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest',
      Accept: 'application/json, text/javascript, */*; q=0.01',
    },
    body: `id=${encodeURIComponent(input.variantId)}&quantity=${encodeURIComponent(input.quantity)}`,
  });

  if (storeRes.status === 0) {
    logger.error('storefront cart-add failed', { shop_domain: shopDomain, error: storeRes.error });
    return { kind: 'proxy_failed', message: storeRes.error ?? 'network' };
  }

  const contentType = storeRes.headers?.get('content-type') || '';
  const payload: unknown = contentType.includes('json')
    ? (parseJson<unknown>(storeRes) ?? storeRes.rawText)
    : storeRes.rawText;
  if (!storeRes.ok) return { kind: 'store_error', status: storeRes.status, detail: payload };
  return { kind: 'ok', item: payload, shopDomain };
}
