import type { Request, Response } from 'express';
import express from 'express';
import { logger } from '../../lib/logger.js';
import { dispatchWebhook } from './registry.js';
import { verifyHaravanWebhook, verifyHubToken } from './verify.js';
import { resolveWebhookTopic } from './webhookTopic.js';
import { parseWebhookOrgIdFromRequest } from './parseWebhookOrgId.js';

function readWebhookTopic(req: Request): string {
  const header = req.get('X-Haravan-Topic') ?? req.get('x-haravan-topic') ?? '';
  if (header.trim()) return resolveWebhookTopic(header);
  const body = req.body;
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const t = (body as Record<string, unknown>).topic;
    if (typeof t === 'string' && t.trim()) return resolveWebhookTopic(t);
  }
  return 'unknown';
}

const jsonWithRawBody = express.json({
  verify: (req: Request & { rawBody?: Buffer }, _res, buf: Buffer) => {
    req.rawBody = buf;
  },
});

function handleWebhookPost(req: Request & { rawBody?: Buffer }, res: Response): void {
  const topic = readWebhookTopic(req);
  const orgId = parseWebhookOrgIdFromRequest(req);

  res.status(200).json({ received: true });

  if (!verifyHaravanWebhook(req)) {
    logger.warn('webhook: HMAC verify failed, skipped', {
      topic,
      org_id: orgId ?? undefined,
    });
    return;
  }

  const bodyKeys =
    req.body && typeof req.body === 'object' && !Array.isArray(req.body)
      ? Object.keys(req.body as Record<string, unknown>).join(',')
      : '';

  logger.info('webhook received', {
    topic,
    org_id: orgId ?? undefined,
    subscription_id: req.get('X-Haravan-Subscription-Id') ?? undefined,
    body_keys: bodyKeys || undefined,
  });

  void dispatchWebhook(topic, req, res).catch((err: unknown) => {
    logger.error('webhook dispatch failed', { topic, err });
  });
}

export function createWebhookRouter(): express.Router {
  const router = express.Router();

  router.get('/', (req, res) => {
    const mode = (req.query['hub.mode'] as string)?.trim();
    const token = (req.query['hub.verify_token'] as string)?.trim() ?? '';
    const challenge = (req.query['hub.challenge'] as string)?.trim() ?? '';
    if (mode === 'subscribe') {
      if (verifyHubToken(token)) res.status(200).type('text/plain').send(challenge);
      else res.status(401).send('Forbidden');
      return;
    }
    res.status(200).json({ ok: true, service: 'haravan-widget-webhook' });
  });

  router.post('/', jsonWithRawBody, handleWebhookPost);
  router.post('/*', jsonWithRawBody, handleWebhookPost);

  return router;
}
