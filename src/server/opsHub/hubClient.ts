import { OpsHeader, OPS_REQUEST_TIMEOUT_MS } from '../../shared/constants/opsHub.js';
import { httpRequest } from '../lib/http/httpClient.js';
import type { OpsHubConfig } from './config.js';
import { signOpsBody } from './signature.js';

const OPS_HUB_SERVICE = 'ops-hub';

export const OpsHubPath = {
  Events: '/api/ingest/v1/events',
  Snapshot: '/api/ingest/v1/snapshot',
} as const;

export type OpsHubPath = (typeof OpsHubPath)[keyof typeof OpsHubPath];

export interface OpsHubPostResult {
  ok: boolean;
  status: number;
  error: string | null;
}

export async function postToOpsHub(config: OpsHubConfig, path: OpsHubPath, body: unknown, now: Date): Promise<OpsHubPostResult> {
  const rawBody = JSON.stringify(body);
  const timestampSec = Math.floor(now.getTime() / 1000);
  const res = await httpRequest(`${config.url}${path}`, {
    service: OPS_HUB_SERVICE,
    method: 'POST',
    timeoutMs: OPS_REQUEST_TIMEOUT_MS,
    retry: false,
    headers: {
      'Content-Type': 'application/json',
      [OpsHeader.App]: config.appId,
      [OpsHeader.Timestamp]: String(timestampSec),
      [OpsHeader.Signature]: signOpsBody(config.secret, timestampSec, rawBody),
    },
    body: rawBody,
  });
  return { ok: res.ok, status: res.status, error: res.ok ? null : (res.error ?? `http_${res.status}`) };
}
