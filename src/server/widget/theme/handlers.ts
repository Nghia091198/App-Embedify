import type { Response } from 'express';
import { isSupportedThemeContract } from '../../../shared/constants/themeContract.js';
import { extractThemeDeclarationFromHtml } from '../../../shared/schemas/theme.js';
import type { ThemeStatusResponse } from '../../../shared/types/theme.js';
import type { HaravanRequest } from '../../haravan/types/index.js';
import { httpRequest } from '../../lib/http/httpClient.js';
import { logger } from '../../lib/logger.js';
import { noStore, requireShopSession } from '../http.js';
import { productLinkBaseForOrg } from '../renderFlags.js';

const STOREFRONT_FETCH_TIMEOUT_MS = 8_000;

/**
 * GET /api/admin/theme-status — theme của shop có thuộc hệ sinh thái Embedify không.
 * Đọc khai báo `#embedify-theme` từ trang chủ storefront (theme tự khai báo; không cần quyền themes của Haravan).
 */
export async function adminThemeStatus(req: HaravanRequest, res: Response): Promise<void> {
  const shop = requireShopSession(req, res);
  if (!shop) return;

  const storefront = await productLinkBaseForOrg(shop.orgId);
  if (!storefront) {
    noStore(res).json({ declaration: null, supported: false, error: 'shop_domain_unknown' } satisfies ThemeStatusResponse);
    return;
  }

  const page = await httpRequest(`${storefront}/`, {
    service: 'storefront',
    method: 'GET',
    headers: { Accept: 'text/html' },
    timeoutMs: STOREFRONT_FETCH_TIMEOUT_MS,
  });
  if (!page.ok) {
    logger.warn('theme status: storefront fetch failed', { org_id: shop.orgId, status: page.status, error: page.error });
    noStore(res).json({ declaration: null, supported: false, error: 'storefront_unreachable' } satisfies ThemeStatusResponse);
    return;
  }

  const declaration = extractThemeDeclarationFromHtml(page.rawText);
  noStore(res).json({ declaration, supported: isSupportedThemeContract(declaration) } satisfies ThemeStatusResponse);
}
