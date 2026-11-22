import { describe, expect, it } from 'vitest';
import { formatTraceparent, parseTraceparent, startSpan } from '@/server/lib/tracing';

const TRACE = '4bf92f3577b34da6a3ce929d0e0e4736';
const PARENT = '00f067aa0ba902b7';

describe('W3C traceparent', () => {
  it('đọc header hợp lệ', () => {
    expect(parseTraceparent(`00-${TRACE}-${PARENT}-01`)).toEqual({ traceId: TRACE, parentSpanId: PARENT, sampled: true });
    expect(parseTraceparent(`00-${TRACE}-${PARENT}-00`)?.sampled).toBe(false);
  });

  it('sai định dạng / id toàn số 0 → null', () => {
    expect(parseTraceparent('abc')).toBeNull();
    expect(parseTraceparent(`00-${'0'.repeat(32)}-${PARENT}-01`)).toBeNull();
    expect(parseTraceparent(`00-${TRACE}-${'0'.repeat(16)}-01`)).toBeNull();
    expect(parseTraceparent(undefined)).toBeNull();
  });

  it('nối trace của bên gọi: giữ trace-id, span mới, parent = span bên gọi', () => {
    const span = startSpan(`00-${TRACE}-${PARENT}-01`);
    expect(span.traceId).toBe(TRACE);
    expect(span.parentSpanId).toBe(PARENT);
    expect(span.spanId).toMatch(/^[0-9a-f]{16}$/);
    expect(span.spanId).not.toBe(PARENT);
  });

  it('không có header → mở trace mới', () => {
    const span = startSpan(null);
    expect(span.traceId).toMatch(/^[0-9a-f]{32}$/);
    expect(span.parentSpanId).toBeNull();
    expect(formatTraceparent(span)).toBe(`00-${span.traceId}-${span.spanId}-01`);
  });
});
