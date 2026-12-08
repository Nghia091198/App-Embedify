import { createHmac, timingSafeEqual } from 'node:crypto';
import { OPS_SIGNATURE_MAX_SKEW_SEC, OPS_SIGNATURE_PREFIX } from '../../shared/constants/opsHub.js';

export function signOpsBody(secret: string, timestampSec: number, rawBody: string): string {
  const digest = createHmac('sha256', secret).update(`${timestampSec}.${rawBody}`).digest('hex');
  return `${OPS_SIGNATURE_PREFIX}${digest}`;
}

export const OpsSignatureError = {
  Missing: 'missing_signature',
  Stale: 'stale_timestamp',
  Mismatch: 'bad_signature',
} as const;

export type OpsSignatureError = (typeof OpsSignatureError)[keyof typeof OpsSignatureError];

export interface VerifyOpsSignatureInput {
  secret: string;
  timestamp: string | undefined;
  signature: string | undefined;
  rawBody: string;
  nowSec: number;
}

export function verifyOpsSignature({ secret, timestamp, signature, rawBody, nowSec }: VerifyOpsSignatureInput): OpsSignatureError | null {
  if (!timestamp || !signature) return OpsSignatureError.Missing;
  const timestampSec = Number(timestamp);
  if (!Number.isInteger(timestampSec) || Math.abs(nowSec - timestampSec) > OPS_SIGNATURE_MAX_SKEW_SEC) return OpsSignatureError.Stale;
  const expected = Buffer.from(signOpsBody(secret, timestampSec, rawBody));
  const received = Buffer.from(signature);
  return expected.length === received.length && timingSafeEqual(expected, received) ? null : OpsSignatureError.Mismatch;
}
