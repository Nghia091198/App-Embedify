import { describe, expect, it } from 'vitest';
import { OpsSignatureError, signOpsBody, verifyOpsSignature } from '@/server/opsHub/signature';
import { OPS_SIGNATURE_MAX_SKEW_SEC } from '@/shared/constants/opsHub';

const SECRET = 'hub-secret';
const NOW = 1_800_000_000;
const BODY = '{"type":"shop.lock"}';

describe('chữ ký Ops Hub', () => {
  it('ký theo HMAC-SHA256 của "timestamp.body", có tiền tố sha256=', () => {
    expect(signOpsBody(SECRET, NOW, BODY)).toMatch(/^sha256=[0-9a-f]{64}$/);
    expect(signOpsBody(SECRET, NOW, BODY)).not.toBe(signOpsBody(SECRET, NOW + 1, BODY));
  });

  it('chữ ký đúng và trong khung giờ thì hợp lệ', () => {
    const signature = signOpsBody(SECRET, NOW, BODY);
    expect(verifyOpsSignature({ secret: SECRET, timestamp: String(NOW), signature, rawBody: BODY, nowSec: NOW + 10 })).toBeNull();
  });

  it('thiếu header, lệch giờ quá 5 phút, sai body hoặc sai khoá đều bị từ chối', () => {
    const signature = signOpsBody(SECRET, NOW, BODY);
    expect(verifyOpsSignature({ secret: SECRET, timestamp: undefined, signature, rawBody: BODY, nowSec: NOW })).toBe(OpsSignatureError.Missing);
    expect(
      verifyOpsSignature({ secret: SECRET, timestamp: String(NOW), signature, rawBody: BODY, nowSec: NOW + OPS_SIGNATURE_MAX_SKEW_SEC + 1 }),
    ).toBe(OpsSignatureError.Stale);
    expect(verifyOpsSignature({ secret: SECRET, timestamp: String(NOW), signature, rawBody: `${BODY} `, nowSec: NOW })).toBe(OpsSignatureError.Mismatch);
    expect(verifyOpsSignature({ secret: 'other', timestamp: String(NOW), signature, rawBody: BODY, nowSec: NOW })).toBe(OpsSignatureError.Mismatch);
  });
});
