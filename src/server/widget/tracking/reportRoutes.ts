import { zValidator } from '@hono/zod-validator';
import type { Hono } from 'hono';
import { ApiErrorCode } from '../../../shared/constants/apiErrors.js';
import { ApiRoute } from '../../../shared/constants/apiRoutes.js';
import { TrackingEventLogFormat } from '../../../shared/constants/trackingReport.js';
import {
  trackingEventLogQuerySchema,
  trackingEventsQuerySchema,
  trackingSummaryQuerySchema,
} from '../../../shared/schemas/trackingReport.js';
import type { AppEnv } from '../../hono/env.js';
import { jsonError } from '../../hono/errors.js';
import { getShopSession, requireSession } from '../../hono/middleware/session.js';
import { validationHook } from '../../hono/validation.js';
import { loadTrackingEventLog, loadTrackingEventLogCsv } from './loadTrackingEventLog.js';
import { loadTrackingEvents } from './loadTrackingEvents.js';
import { loadTrackingSummary } from './loadTrackingSummary.js';

export function registerAdminTrackingReportRoutes(app: Hono<AppEnv>): void {
  app.use(ApiRoute.AdminTrackingSummary, requireSession());
  app.use(ApiRoute.AdminTrackingEvents, requireSession());
  app.use(ApiRoute.AdminTrackingEventLog, requireSession());

  app.get(
    ApiRoute.AdminTrackingSummary,
    zValidator('query', trackingSummaryQuerySchema, validationHook),
    async function getAdminTrackingSummary(c) {
      const shop = getShopSession(c);
      if (!shop) return jsonError(c, ApiErrorCode.NoOrg);
      const body = await loadTrackingSummary({
        orgId: shop.orgId,
        token: shop.token,
        range: c.req.valid('query').range,
      });
      c.header('Cache-Control', 'no-store');
      return c.json(body);
    },
  );

  app.get(
    ApiRoute.AdminTrackingEventLog,
    zValidator('query', trackingEventLogQuerySchema, validationHook),
    async function getAdminTrackingEventLog(c) {
      const shop = getShopSession(c);
      if (!shop) return jsonError(c, ApiErrorCode.NoOrg);
      const query = c.req.valid('query');
      const args = { orgId: shop.orgId, token: shop.token, query };
      c.header('Cache-Control', 'no-store');
      if (query.format === TrackingEventLogFormat.Csv) {
        const csv = await loadTrackingEventLogCsv(args);
        c.header('Content-Type', 'text/csv; charset=utf-8');
        const day = new Date().toISOString().slice(0, 10);
        c.header('Content-Disposition', `attachment; filename="embedify-su-kien-${day}.csv"`);
        return c.body(csv);
      }
      return c.json(await loadTrackingEventLog(args));
    },
  );

  app.get(
    ApiRoute.AdminTrackingEvents,
    zValidator('query', trackingEventsQuerySchema, validationHook),
    async function listAdminTrackingEvents(c) {
      const shop = getShopSession(c);
      if (!shop) return jsonError(c, ApiErrorCode.NoOrg);
      const result = await loadTrackingEvents({ orgId: shop.orgId, token: shop.token, query: c.req.valid('query') });
      if (result.kind === 'bad_cursor') return jsonError(c, ApiErrorCode.BadParams);
      c.header('Cache-Control', 'no-store');
      return c.json(result.body);
    },
  );
}
