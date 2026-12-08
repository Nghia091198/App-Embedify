import type { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { ApiErrorCode } from '../../shared/constants/apiErrors.js';
import { ApiRoute } from '../../shared/constants/apiRoutes.js';
import { OpsCommandType, OpsHeader } from '../../shared/constants/opsHub.js';
import { opsCommandSchema } from '../../shared/schemas/opsHub.js';
import type { OpsCommandResult } from '../../shared/types/opsHub.js';
import { findOpsCommandResult, saveOpsCommand } from '../db/opsCommands.js';
import type { AppEnv } from '../hono/env.js';
import { jsonError } from '../hono/errors.js';
import { logger } from '../lib/logger.js';
import { executeOpsCommand, OpsCommandError } from './commands.js';
import { getOpsHubConfig } from './config.js';
import { verifyOpsSignature } from './signature.js';

const OPS_COMMAND_MAX_BYTES = 32 * 1024;
const KNOWN_COMMANDS = new Set<string>(Object.values(OpsCommandType));

export const OpsCommandRejection = {
  WrongApp: 'wrong_app',
  InvalidJson: 'invalid_json',
  Unsupported: 'unsupported_command',
  Invalid: 'invalid_command',
} as const;

const STATUS_BY_ERROR: Record<string, 400 | 404> = {
  [OpsCommandError.ShopNotFound]: 404,
  [OpsCommandError.FeedbackNotFound]: 404,
};

function commandTypeOf(raw: unknown): string | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const type = (raw as { type?: unknown }).type;
  return typeof type === 'string' ? type : null;
}

export function registerOpsHubRoutes(app: Hono<AppEnv>): void {
  app.post(
    ApiRoute.OpsCommands,
    bodyLimit({ maxSize: OPS_COMMAND_MAX_BYTES, onError: (c) => jsonError(c, ApiErrorCode.PayloadTooLarge) }),
    async function opsCommand(c) {
      const config = getOpsHubConfig();
      if (!config.enabled) return jsonError(c, ApiErrorCode.NotFound);
      if (c.req.header(OpsHeader.App) !== config.appId) return c.json({ ok: false, error: OpsCommandRejection.WrongApp }, 401);

      const rawBody = await c.req.text();
      const signatureError = verifyOpsSignature({
        secret: config.secret,
        timestamp: c.req.header(OpsHeader.Timestamp),
        signature: c.req.header(OpsHeader.Signature),
        rawBody,
        nowSec: Math.floor(Date.now() / 1000),
      });
      if (signatureError) return c.json({ ok: false, error: signatureError }, 401);

      let raw: unknown;
      try {
        raw = JSON.parse(rawBody);
      } catch {
        return c.json({ ok: false, error: OpsCommandRejection.InvalidJson }, 400);
      }
      const type = commandTypeOf(raw);
      if (type !== null && !KNOWN_COMMANDS.has(type)) return c.json({ ok: false, error: OpsCommandRejection.Unsupported }, 400);
      const parsed = opsCommandSchema.safeParse(raw);
      if (!parsed.success) return c.json({ ok: false, error: OpsCommandRejection.Invalid }, 400);
      const command = parsed.data;

      try {
        const previous = await findOpsCommandResult(command.command_id);
        if (previous) return c.json<OpsCommandResult>({ ...(previous as unknown as OpsCommandResult), duplicate: true });

        const result = await executeOpsCommand(command);
        await saveOpsCommand({ commandId: command.command_id, type: command.type, orgId: command.org_id, result: { ...result } });
        logger.info('ops command handled', { type: command.type, org_id: command.org_id, ok: result.ok, error: result.error });
        return c.json<OpsCommandResult>(result, result.ok ? 200 : (STATUS_BY_ERROR[result.error ?? ''] ?? 400));
      } catch (err) {
        logger('opsCommand', ApiRoute.OpsCommands, err, { type: command.type, org_id: command.org_id });
        return jsonError(c, ApiErrorCode.ServiceUnavailable);
      }
    },
  );
}
