import type { Response } from 'express';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { configuredBlocksByType } from '../../db/widgetBlocksConfigured.js';
import {
  getWidgetConfigParsed,
  getWidgetConfigRows,
  type PersistedWidgetConfig,
  saveWidgetConfig,
} from '../../db/widgetConfig.js';
import type { HaravanRequest } from '../../haravan/types/index.js';
import { sendError } from '../../lib/http/sendError.js';
import { logger } from '../../lib/logger.js';
import { noStore } from '../http.js';
import { buildConfigUpdate } from './configUpdate.js';

function requireOrgId(req: HaravanRequest, res: Response): string | null {
  const orgId = req.haravanSession?.orgid;
  if (!orgId) {
    sendError(res, ApiErrorCode.NoOrg);
    return null;
  }
  return String(orgId);
}

// ─── GET /api/admin/config ──────────────────────────────────
export async function adminGetConfig(req: HaravanRequest, res: Response): Promise<void> {
  const orgId = requireOrgId(req, res);
  if (!orgId) return;
  const [config, raw, configured_blocks] = await Promise.all([
    getWidgetConfigParsed(orgId),
    getWidgetConfigRows(orgId),
    configuredBlocksByType(orgId),
  ]);
  noStore(res).json({ config, raw, configured_blocks });
}

// ─── POST /api/admin/config ─────────────────────────────────
export async function adminPostConfig(req: HaravanRequest, res: Response): Promise<void> {
  const orgId = requireOrgId(req, res);
  if (!orgId) return;
  const entries = buildConfigUpdate((req.body ?? {}) as Record<string, unknown>);
  if (entries.length > 0) {
    await saveWidgetConfig(orgId, Object.fromEntries(entries) as PersistedWidgetConfig);
  }
  logger.info('config updated', { org_id: orgId, keys: entries.map(([k]) => k).join(',') });
  res.json({ ok: true, config: await getWidgetConfigParsed(orgId) });
}
