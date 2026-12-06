import { ApiRoute } from '../../../../shared/constants/apiRoutes.js';
import { listProductCacheRows } from '../../../db/widgetEventsReport.js';
import { fetchProductSnapshotsByIds } from '../../../haravan/services/products.js';
import { logger } from '../../../lib/logger.js';
import { createProductLabelCache, type ProductLabelDeps } from './productLabels.js';

const sharedCache = createProductLabelCache();

export const productLabelDeps: ProductLabelDeps = {
  listCacheRows: listProductCacheRows,
  fetchSnapshots: fetchProductSnapshotsByIds,
  cache: sharedCache,
  now: Date.now,
  onFetchError: (err) => logger('resolveProductLabels', ApiRoute.AdminTrackingEvents, err),
};
