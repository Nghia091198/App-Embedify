import type { Response } from 'express';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { EMBED_PUBLIC_PATH } from '../../../shared/constants/embedContract.js';
import { resolveAppOrigin } from '../../config/appOrigin.js';
import { createScriptTag, purgeWidgetScriptTags } from '../../haravan/services/scriptTags.js';
import type { HaravanRequest } from '../../haravan/types/index.js';
import { sendError } from '../../lib/http/sendError.js';
import { logger } from '../../lib/logger.js';
import { requireAccessToken } from '../http.js';

/**
 * POST /api/admin/snippet/install — cài lại ScriptTag widget-snippet.js lên shop.
 *
 * URL snippet CỐ ĐỊNH (không `?v=`): bản mới tới shop qua `Cache-Control: max-age=300` của static handler,
 * merchant không phải cài lại. Gỡ mọi tag cũ trước (kể cả URL có `?v=` và widget-embed-resize.js đời đầu).
 */
export async function adminSnippetInstall(req: HaravanRequest, res: Response): Promise<void> {
  const token = requireAccessToken(req, res);
  if (!token) return;
  const { origin } = resolveAppOrigin(req);
  if (!origin) {
    sendError(res, ApiErrorCode.AppOriginMissing);
    return;
  }
  const snippetSrc = `${origin}${EMBED_PUBLIC_PATH.SNIPPET}`;
  const purged = await purgeWidgetScriptTags(token, origin);
  const snippetOk = await createScriptTag(token, snippetSrc);

  const orgId = req.haravanSession?.orgid;
  logger.info('snippet install', { org_id: orgId, purged, snippet_ok: snippetOk, snippet_src: snippetSrc });
  if (!snippetOk) logger.warn('snippet install failed', { org_id: orgId, snippet_src: snippetSrc });

  res.json({
    ok: snippetOk,
    purged,
    snippet_ok: snippetOk,
    snippet_src: snippetSrc,
    /** @deprecated dùng snippet_src */
    src: snippetSrc,
  });
}
