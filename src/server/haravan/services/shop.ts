import { isHaravanServiceEmail } from '../../../shared/lib/shopInfo.js';
import { createOmniClient } from '../api/client.js';
import { haravanUserInfo } from '../api/transport.js';

/** Thông tin cửa hàng và người vận hành (dùng khi cài app, trang admin, lịch sử block). */

/**
 * Host storefront (không gồm protocol) để ghép `https://{host}/{link}`.
 * Ưu tiên `domain` (domain bán hàng thật) rồi mới `myharavan_domain`.
 */
export async function getShopDomain(accessToken: string): Promise<string | null> {
  const r = await createOmniClient(accessToken).shop.get();
  if (!r.ok || !r.data) return null;
  const raw = r.data.domain ?? r.data.myharavan_domain ?? null;
  if (raw == null) return null;
  return String(raw).trim().replace(/^https?:\/\//i, '').replace(/\/$/, '') || null;
}

/** Email liên hệ của cửa hàng (Cài đặt → Chung). */
export async function getShopContactEmail(accessToken: string): Promise<string | null> {
  const r = await createOmniClient(accessToken).shop.get();
  const email = r.ok && r.data?.email ? String(r.data.email).trim() : '';
  return email || null;
}

/** Email của một người — bỏ email hệ thống Haravan (không phải người thật). */
function personEmail(raw: unknown): string | null {
  if (raw == null) return null;
  const email = String(raw).trim();
  return email && !isHaravanServiceEmail(email) ? email : null;
}

/**
 * Email người cấp quyền OAuth (KHÔNG phải email cửa hàng). Thử lần lượt:
 *   1. email trong id_token  2. /connect/userinfo  3. user theo `sub`  4. chủ tài khoản  5. user đầu tiên có email
 */
export async function getHaravanOperatorEmail(
  accessToken: string,
  hints?: { sub?: string | null; claimEmail?: string | null },
): Promise<string | null> {
  const fromClaim = personEmail(hints?.claimEmail);
  if (fromClaim) return fromClaim;

  const userInfo = await haravanUserInfo<{ email?: string }>(accessToken);
  const fromUserInfo = userInfo.ok ? personEmail(userInfo.data?.email) : null;
  if (fromUserInfo) return fromUserInfo;

  const omni = createOmniClient(accessToken);
  const sub = hints?.sub?.trim() ?? '';
  if (/^\d+$/.test(sub)) {
    const user = await omni.users.get(sub);
    const fromUser = user.ok ? personEmail(user.data?.email) : null;
    if (fromUser) return fromUser;
  }

  const users = await omni.users.list();
  if (!users.ok || !users.data?.length) return null;
  const fromOwner = personEmail(users.data.find((u) => u.account_owner)?.email);
  if (fromOwner) return fromOwner;
  for (const u of users.data) {
    const email = personEmail(u.email);
    if (email) return email;
  }
  return null;
}
