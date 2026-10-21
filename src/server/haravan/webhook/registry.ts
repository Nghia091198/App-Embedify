import type { Request, Response } from 'express';
import { logger } from '../../lib/logger.js';
import { WIDGET_DEFAULTS } from '../../../shared/lib/widgetDefaults.js';
import { handleAppSubscriptionUpdate } from './handlers/appSubscriptionUpdate.js';
import { handleAppUninstalled } from './handlers/appUninstalled.js';
import { handleProductDeleted } from './handlers/productDeleted.js';
import { handleProductUpdated } from './handlers/productUpdated.js';

export const WEBHOOK_TOPICS_ACTIVE = [
  'app/uninstalled',
  'products/update',
  'products/deleted',
  ...(WIDGET_DEFAULTS.BILLING_ENABLED ? (['app_subscriptions/update'] as const) : []),
];

export async function dispatchWebhook(topic: string, req: Request, _res: Response): Promise<void> {
  switch (topic) {
    case 'app/uninstalled':
      await handleAppUninstalled(req);
      return;
    case 'products/update':
      await handleProductUpdated(req);
      return;
    case 'products/deleted':
      await handleProductDeleted(req);
      return;
    case 'app_subscriptions/update':
      if (WIDGET_DEFAULTS.BILLING_ENABLED) {
        await handleAppSubscriptionUpdate(req);
      }
      return;
    default:
      logger.warn('webhook: unhandled topic', { topic });
      return;
  }
}
