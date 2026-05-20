import type { Request } from 'express';
import { logger } from '../../../lib/logger.js';
import {
  deleteSessionsByOrgId,
  deleteWidgetDataByOrgId,
  getHaravanSessionByOrgId,
} from '../../../db/sessionStore.js';
import { getSupabaseAdmin } from '../../../db/client.js';
import { parseWebhookOrgIdFromRequest, webhookBodyDebugKeys } from '../parseWebhookOrgId.js';
import { haravanJson } from '../../../lib/haravanApi.js';
import { buildHaravanProductBodyPlain } from '../../../lib/haravanProductDescription.js';
import { stripAllHaravanWidgetSections } from '../../../lib/mergeBodyForHaravan.js';
import type { WidgetContentType } from '../../../types/widget.js';

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Fetch body_html hiện tại của content từ Haravan,
 * strip widget markers, push lại.
 * Bỏ qua lỗi per-content — không block toàn bộ cleanup.
 */
async function cleanHaravanContentBody(
  token: string,
  contentType: WidgetContentType,
  contentId: string,
  blogId?: string,
): Promise<void> {
  try {
    let currentBody = '';

    if (contentType === 'page') {
      const { ok, data } = await haravanJson<{ page?: { body_html?: string } }>(
        `/web/pages/${contentId}.json`,
        token,
      );
      if (!ok || !data?.page) return;
      currentBody = data.page.body_html ?? '';
    } else if (contentType === 'article') {
      if (!blogId) return;
      const { ok, data } = await haravanJson<{ article?: { body_html?: string } }>(
        `/web/blogs/${blogId}/articles/${contentId}.json`,
        token,
      );
      if (!ok || !data?.article) return;
      currentBody = data.article.body_html ?? '';
    } else if (contentType === 'product') {
      const { ok, data } = await haravanJson<{ product?: { body_html?: string } }>(
        `/com/products/${contentId}.json`,
        token,
      );
      if (!ok || !data?.product) return;
      currentBody = data.product.body_html ?? '';
    }

    if (
      !currentBody.includes('<!--wg:') &&
      !currentBody.includes('wg-block-placeholder')
    ) {
      return;
    }

    const cleanedBody = stripAllHaravanWidgetSections(currentBody);

    if (contentType === 'page') {
      await haravanJson(`/web/pages/${contentId}.json`, token, {
        method: 'PUT',
        body: JSON.stringify({ page: { id: contentId, body_html: cleanedBody } }),
      });
    } else if (contentType === 'article' && blogId) {
      await haravanJson(`/web/blogs/${blogId}/articles/${contentId}.json`, token, {
        method: 'PUT',
        body: JSON.stringify({ article: { id: contentId, body_html: cleanedBody } }),
      });
    } else if (contentType === 'product') {
      const bodyPlain = buildHaravanProductBodyPlain(cleanedBody);
      await haravanJson(`/com/products/${contentId}.json`, token, {
        method: 'PUT',
        body: JSON.stringify({
          product: {
            id: contentId,
            body_html: cleanedBody,
            body_plain: bodyPlain ?? '',
          },
        }),
      });
    }
  } catch (err) {
    logger.warn('cleanHaravanContentBody failed', {
      content_type: contentType,
      content_id: contentId,
    });
    console.warn('[uninstall] clean content failed:', contentType, contentId, err);
  }
}

/**
 * Clean tất cả body_html trên Haravan của org.
 * Dùng access_token còn hợp lệ tại thời điểm nhận hook uninstall.
 */
async function cleanAllHaravanBodies(token: string, orgId: string): Promise<void> {
  try {
    const admin = getSupabaseAdmin();

    const { data: blocks, error } = await admin
      .from('widget_blocks')
      .select('content_type, content_id, blog_id')
      .eq('org_id', orgId)
      .is('deleted_at', null);

    if (error || !blocks?.length) return;

    const seen = new Set<string>();
    const targets: Array<{ type: WidgetContentType; id: string; blogId?: string }> = [];
    for (const b of blocks) {
      const key = `${b.content_type}:${b.content_id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      targets.push({
        type: b.content_type as WidgetContentType,
        id: String(b.content_id),
        blogId: b.blog_id ? String(b.blog_id) : undefined,
      });
    }

    logger.info('uninstall: cleaning Haravan bodies', {
      org_id: orgId,
      content_count: targets.length,
    });

    for (const t of targets) {
      await cleanHaravanContentBody(token, t.type, t.id, t.blogId);
      await wait(200);
    }

    logger.info('uninstall: Haravan bodies cleaned', {
      org_id: orgId,
      cleaned: targets.length,
    });
  } catch (err) {
    logger.warn('cleanAllHaravanBodies failed', { org_id: orgId });
    console.warn('[uninstall] cleanAllHaravanBodies error:', err);
  }
}

/** Response đã 200 ở router /hook — chỉ cleanup. */
export async function handleAppUninstalled(req: Request): Promise<void> {
  const orgId = parseWebhookOrgIdFromRequest(req);
  if (!orgId) {
    logger.warn('app/uninstalled: missing org_id — skip cleanup', {
      body_keys: webhookBodyDebugKeys(req),
    });
    return;
  }

  logger.info('webhook_app_uninstalled start', { org_id: orgId });

  try {
    const session = await getHaravanSessionByOrgId(orgId);

    if (session?.access_token) {
      await cleanAllHaravanBodies(session.access_token, orgId);
    } else {
      logger.warn('app/uninstalled: no session/token — skip Haravan body cleanup', {
        org_id: orgId,
      });
    }

    await deleteWidgetDataByOrgId(orgId);
    await deleteSessionsByOrgId(orgId);

    logger.info('webhook_app_uninstalled complete', { org_id: orgId });
  } catch (err) {
    logger.error('app/uninstalled cleanup failed', { org_id: orgId });
    console.error('[webhook] app/uninstalled error:', err);
  }
}
