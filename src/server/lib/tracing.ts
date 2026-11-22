import { randomBytes } from 'node:crypto';

/**
 * W3C Trace Context (`traceparent: 00-<trace-id 32 hex>-<span-id 16 hex>-<flags 2 hex>`).
 * Nhận trace từ proxy / client nếu có, ngược lại mở trace mới — mỗi request vào là một span mới trong trace đó.
 */

const TRACEPARENT_RE = /^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/;
const ALL_ZERO_RE = /^0+$/;

export interface TraceSpan {
  traceId: string;
  spanId: string;
  /** Span của bên gọi (null = request này mở trace). */
  parentSpanId: string | null;
  sampled: boolean;
}

const hex = (bytes: number) => randomBytes(bytes).toString('hex');

/** Header hợp lệ → phần đã tách; sai định dạng / id toàn số 0 (spec cấm) → null. */
export function parseTraceparent(header: string | null | undefined): Omit<TraceSpan, 'spanId'> | null {
  const match = TRACEPARENT_RE.exec(String(header ?? '').trim().toLowerCase());
  if (!match) return null;
  const [, traceId, parentSpanId, flags] = match;
  if (ALL_ZERO_RE.test(traceId) || ALL_ZERO_RE.test(parentSpanId)) return null;
  return { traceId, parentSpanId, sampled: (parseInt(flags, 16) & 1) === 1 };
}

export function startSpan(incomingTraceparent: string | null | undefined): TraceSpan {
  const parent = parseTraceparent(incomingTraceparent);
  return {
    traceId: parent?.traceId ?? hex(16),
    spanId: hex(8),
    parentSpanId: parent?.parentSpanId ?? null,
    sampled: parent?.sampled ?? true,
  };
}

export function formatTraceparent(span: Pick<TraceSpan, 'traceId' | 'spanId' | 'sampled'>): string {
  return `00-${span.traceId}-${span.spanId}-${span.sampled ? '01' : '00'}`;
}
