import { getBillingConfig } from './billing/config.js';
import { pingDatabase } from './db/health.js';
import { getHaravanAuthConfig, missingHaravanEnv } from './haravan/auth/config.js';
import { HONO_ROUTES } from './hono/app.js';
import { logger, loggerSettings } from './lib/logger.js';
import { getSupportChatConfig, missingSupportChatEnv } from './support/config.js';
import { getTrackingConfig } from './widget/tracking/config.js';
import { getOpsHubConfig, missingOpsHubEnv } from './opsHub/config.js';

/**
 * Báo cáo lúc khởi động (production + `npm run dev`): đọc terminal là biết log, cấu hình Haravan, DB có sẵn sàng không.
 * Mỗi mục 1 dòng, tên cố định để tìm nhanh. KHÔNG in secret (client_id chỉ báo có / không).
 * Không throw — báo cáo lỗi không được làm sập server.
 */
export async function logStartupReport(mode: string): Promise<void> {
  logger.info('logger ready', { mode, ...loggerSettings() });

  const haravan = getHaravanAuthConfig();
  const missing = missingHaravanEnv(haravan);
  const haravanFields = {
    client_id_set: Boolean(haravan.clientId),
    redirect_uri: haravan.redirectUri || null,
    app_origin: haravan.appOrigin,
  };
  if (missing.length) logger.warn('haravan config', { ...haravanFields, missing });
  else logger.info('haravan config', haravanFields);

  const db = await pingDatabase();
  if (db.ok) logger.info('supabase connected', { ms: db.ms });
  else logger.error('supabase connection failed', { ms: db.ms, error: db.error });

  logger.info('routes ready', {
    hono_routes: HONO_ROUTES,
    billing_enabled: getBillingConfig().enabled,
    tracking_enabled: getTrackingConfig().enabled,
  });

  const supportMissing = missingSupportChatEnv();
  if (supportMissing.length) logger.warn('support chat disabled', { missing: supportMissing });
  else logger.info('support chat enabled', { telegram_chat_id: getSupportChatConfig().chatId });

  const opsHubMissing = missingOpsHubEnv();
  if (opsHubMissing.length) logger.warn('ops hub disabled', { missing: opsHubMissing });
  else logger.info('ops hub enabled', { app_id: getOpsHubConfig().appId, url: getOpsHubConfig().url });
}
