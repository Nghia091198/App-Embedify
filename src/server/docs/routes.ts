import type { Hono } from 'hono';
import { ApiErrorCode } from '../../shared/constants/apiErrors.js';
import { ApiRoute } from '../../shared/constants/apiRoutes.js';
import type { AppEnv } from '../hono/env.js';
import { jsonError } from '../hono/errors.js';
import { isApiDocsEnabled } from './config.js';
import { buildOpenApiDocument } from './openapi.js';

const SWAGGER_UI_VERSION = '5';
const SWAGGER_UI_BASE = `https://unpkg.com/swagger-ui-dist@${SWAGGER_UI_VERSION}`;

function swaggerPageHtml(): string {
  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Embedify API</title>
<link rel="stylesheet" href="${SWAGGER_UI_BASE}/swagger-ui.css">
</head>
<body>
<div id="swagger-ui"></div>
<script src="${SWAGGER_UI_BASE}/swagger-ui-bundle.js"></script>
<script>
window.ui = SwaggerUIBundle({ url: '${ApiRoute.ApiDocsSpec}', dom_id: '#swagger-ui', persistAuthorization: true });
</script>
</body>
</html>
`;
}

export function registerApiDocsRoutes(app: Hono<AppEnv>): void {
  app.get(ApiRoute.ApiDocs, function getApiDocsPage(c) {
    if (!isApiDocsEnabled()) return jsonError(c, ApiErrorCode.NotFound);
    c.header('Cache-Control', 'no-store');
    c.header('X-Robots-Tag', 'noindex, nofollow');
    return c.html(swaggerPageHtml());
  });

  app.get(ApiRoute.ApiDocsSpec, function getApiDocsSpec(c) {
    if (!isApiDocsEnabled()) return jsonError(c, ApiErrorCode.NotFound);
    c.header('Cache-Control', 'no-store');
    c.header('X-Robots-Tag', 'noindex, nofollow');
    return c.json(buildOpenApiDocument());
  });
}
