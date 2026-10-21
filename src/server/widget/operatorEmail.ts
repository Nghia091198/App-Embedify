import { emailFromShopInfo, mergeShopInfoEmail } from '../../shared/lib/shopInfo.js';
import { type HaravanSessionRow, updateSessionShopInfo } from '../db/sessionStore.js';
import { getHaravanOperatorEmail } from '../haravan/services/shop.js';

/**
 * Email người vận hành shop (ghi vào lịch sử "ai đã sửa").
 * Có sẵn trong session → dùng luôn; chưa có → hỏi Haravan rồi lưu lại vào session cho lần sau.
 */
export async function resolveOperatorEmailForSession(
  session: HaravanSessionRow,
  accessToken: string,
): Promise<string | null> {
  const cached = emailFromShopInfo(session.shop_info);
  if (cached) return cached;
  const fetched = await getHaravanOperatorEmail(accessToken, {
    sub: session.user_sub,
    claimEmail: session.user_email,
  }).catch(() => null);
  if (!fetched) return null;
  try {
    const merged = mergeShopInfoEmail(session.shop_info, fetched);
    await updateSessionShopInfo(session.id, merged);
    session.shop_info = merged;
  } catch {
    // Không ghi được DB vẫn trả email đã lấy — chỉ mất cache cho lần sau.
  }
  return fetched;
}
