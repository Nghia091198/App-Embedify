import express from 'express';
import { ApiRoute } from '../../shared/constants/apiRoutes.js';
import { loadHaravanSession } from '../haravan/auth/session.js';
import { adminCleanupOrphanBlocks } from './blocks/handlers.js';
import { adminGetConfig, adminPostConfig } from './config/handlers.js';
import {
  adminContentDetail,
  adminContentsWithBlocksHas,
  adminListContentsWithBlocks,
} from './contents/handlers.js';
import { asyncMw } from './http.js';
import { adminListProductCollections, adminListProducts, adminProductSnapshots } from './products/handlers.js';
import { adminSnippetInstall } from './snippet/handlers.js';
import { adminThemeStatus } from './theme/handlers.js';

const ADMIN_JSON_LIMIT = '4mb';

/** Bảng route của tính năng widget. Handler nằm theo nghiệp vụ trong blocks/, config/, contents/, products/… */
export function registerWidgetRoutes(app: express.Express): void {
  const json = express.json({ limit: ADMIN_JSON_LIMIT });
  const session = loadHaravanSession;

  // Block
  app.post(ApiRoute.AdminCleanupOrphanBlocks, json, session, asyncMw(adminCleanupOrphanBlocks));

  // Thiết lập
  app.get(ApiRoute.AdminConfig, session, asyncMw(adminGetConfig));
  app.post(ApiRoute.AdminConfig, json, session, asyncMw(adminPostConfig));

  // Nội dung
  app.get(ApiRoute.AdminContentDetail, session, asyncMw(adminContentDetail));
  app.get(ApiRoute.AdminContentsWithBlocksHas, session, asyncMw(adminContentsWithBlocksHas));
  app.get(ApiRoute.AdminContentsWithBlocks, session, asyncMw(adminListContentsWithBlocks));

  // Sản phẩm
  app.get(ApiRoute.AdminProducts, session, asyncMw(adminListProducts));
  app.get(ApiRoute.AdminProductCollections, session, asyncMw(adminListProductCollections));
  app.post(ApiRoute.AdminProductSnapshots, json, session, asyncMw(adminProductSnapshots));

  // Snippet storefront
  app.post(ApiRoute.AdminSnippetInstall, json, session, asyncMw(adminSnippetInstall));

  // Theme hệ sinh thái
  app.get(ApiRoute.AdminThemeStatus, session, asyncMw(adminThemeStatus));
}
