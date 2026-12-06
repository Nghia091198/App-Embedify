import { isBillingEnabled } from '../../billing/entitlements.js';
import { restoreWidgetDataIfDeleted } from '../../db/sessionStore.js';
import { getOrCreateTrialStart } from '../../db/shopTrials.js';
import { createScriptTag, purgeWidgetScriptTags } from '../services/scriptTags.js';
import { getHaravanOperatorEmail, getShopContactEmail, getShopDomain } from '../services/shop.js';
import { logger } from '../../lib/logger.js';
import { parseTrustedAppOrigin } from '../../config/appOrigin.js';
import { mergeShopInfoEmail } from '../../../shared/lib/shopInfo.js';
import { subscribeWebhook } from '../webhook/subscribeApi.js';
import type { MerchantIdentity } from '../types/index.js';

/**
 * Việc cần làm SAU khi merchant cài / mở app — tách khỏi luồng xác thực trong routes.ts.
 */

/** Thông tin shop lưu vào session (chạy trước khi lưu session; lỗi từng phần → null, không chặn đăng nhập). */
export async function collectShopInfo(accessToken: string, who: MerchantIdentity) {
  const [shopDomain, shopContactEmail, operatorEmail] = await Promise.all([
    getShopDomain(accessToken).catch(() => null),
    getShopContactEmail(accessToken).catch(() => null),
    getHaravanOperatorEmail(accessToken, { sub: who.sub, claimEmail: who.email }).catch(() => null),
  ]);
  const shopInfo = mergeShopInfoEmail({ orgid: who.orgid, orgname: who.orgname, shop_domain: shopDomain }, operatorEmail);
  return { shopInfo, shopContactEmail };
}

/**
 * Chạy nền, KHÔNG chặn redirect về app:
 *   - khôi phục dữ liệu widget nếu shop cài lại trong 30 ngày
 *   - đăng ký webhook (app/uninstalled, products/*…)
 *   - cài ScriptTag widget-snippet.js (chỉ khi APP_ORIGIN là HTTPS hợp lệ)
 */
export function runPostInstallTasks(accessToken: string, orgId: string | null): void {
  if (orgId) {
    void restoreWidgetDataIfDeleted(orgId).catch((err: unknown) => {
      logger.warn('post-install: restore widget data failed', { org_id: orgId, err });
    });
    if (isBillingEnabled()) {
      void getOrCreateTrialStart(orgId).catch((err: unknown) => {
        logger.warn('post-install: record trial start failed', { org_id: orgId, err });
      });
    }
  }

  void subscribeWebhook(accessToken).then((ok) => {
    if (!ok) {
      logger.warn(
        'post-install: webhook subscribe failed — kiểm tra Partners: Callback URL /hook, Verify Token, bật event app/uninstalled, scope wh_api',
        { org_id: orgId },
      );
    }
  });

  void (async () => {
    const root = parseTrustedAppOrigin(process.env.APP_ORIGIN);
    if (!root) {
      logger.warn('post-install: bỏ qua ScriptTag — APP_ORIGIN không phải HTTPS hợp lệ', {});
      return;
    }
    try {
      await purgeWidgetScriptTags(accessToken, root).catch(() => 0);
      await createScriptTag(accessToken, `${root}/widget-snippet.js`);
    } catch (err) {
      logger.warn('post-install: ScriptTag install failed', { org_id: orgId, err });
    }
  })();
}
