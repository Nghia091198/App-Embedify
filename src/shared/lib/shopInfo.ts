/** JSON `shop_info` trên `haravan_sessions` (OAuth callback). `email` = mail người thao tác. */
export interface HaravanShopInfo {
  orgid?: string | null;
  orgname?: string | null;
  shop_domain?: string | null;
  /** Email nhân viên / người cấp quyền — dùng hover lịch sử. */
  email?: string | null;
}

export function isHaravanServiceEmail(email: string | null | undefined): boolean {
  const e = email?.trim();
  if (!e) return false;
  return /@s-\d+\.haravan\.com$/i.test(e) || /^app-services-/i.test(e);
}

export function emailFromShopInfo(shopInfo: unknown): string | null {
  if (!shopInfo || typeof shopInfo !== 'object' || Array.isArray(shopInfo)) return null;
  const raw = (shopInfo as HaravanShopInfo).email;
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const email = raw.trim();
  if (isHaravanServiceEmail(email)) return null;
  return email;
}

export function mergeShopInfoEmail(shopInfo: unknown, email: string | null): HaravanShopInfo {
  const base: HaravanShopInfo =
    shopInfo && typeof shopInfo === 'object' && !Array.isArray(shopInfo)
      ? { ...(shopInfo as HaravanShopInfo) }
      : {};
  if (email?.trim() && !isHaravanServiceEmail(email)) {
    base.email = email.trim();
  }
  return base;
}

/** Email hiển thị khi hover tên — ưu tiên mail người thao tác (shop_info.email). */
export function resolveHistoryHoverEmail(
  operatorEmail: string | null | undefined,
  actorEmail: string | null | undefined,
): string | null {
  const fromOperator = operatorEmail?.trim();
  if (fromOperator && !isHaravanServiceEmail(fromOperator)) return fromOperator;
  const fromActor = actorEmail?.trim();
  if (fromActor && !isHaravanServiceEmail(fromActor)) return fromActor;
  return null;
}
