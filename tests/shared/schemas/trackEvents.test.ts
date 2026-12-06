import { describe, expect, it } from 'vitest';
import { TRACK_BATCH_MAX_EVENTS } from '@/shared/constants/tracking';
import { trackEventSchema, trackEventsBatchSchema } from '@/shared/schemas/trackEvents';

function validEvent(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    event_id: 'evt_AbCdEf012345',
    type: 'product_click',
    org_id: '200000883969',
    content_type: 'article',
    content_id: '123',
    block_index: 0,
    product_id: '5005',
    visitor_id: 'visitorAbCdEf123456',
    render_mode: 'iframe',
    source: 'block',
    method: 'direct',
    occurred_at: 1_800_000_000_000,
    ...overrides,
  };
}

describe('trackEventSchema', () => {
  it('sự kiện hợp lệ tối thiểu', () => {
    expect(trackEventSchema.safeParse(validEvent()).success).toBe(true);
  });

  it('sự kiện hợp lệ đầy đủ trường tuỳ chọn', () => {
    const parsed = trackEventSchema.safeParse(
      validEvent({
        type: 'atc_direct',
        variant_id: '9001000001',
        quantity: 3,
        theme_family: 'FOX',
        render_mode: 'theme',
        source: 'quickview',
        method: 'cart_diff',
      }),
    );
    expect(parsed.success).toBe(true);
  });

  it.each(['direct', 'cart_diff', 'form_submit', 'cart_event'])('method %s hợp lệ', (method) => {
    expect(trackEventSchema.safeParse(validEvent({ method })).success).toBe(true);
  });

  it('atc_assisted: event_id = click_event_id + ":a" qua schema, method cart_event hợp lệ', () => {
    const parsed = trackEventSchema.safeParse(
      validEvent({ type: 'atc_assisted', event_id: 'ClickEventIdAAAAAAAAAAAA:a', method: 'cart_event', variant_id: '5005001', quantity: 2 }),
    );
    expect(parsed.success).toBe(true);
  });

  it.each(['', 'magic', 'CART_EVENT', 'cart-event'])('method lạ %j bị từ chối', (method) => {
    expect(trackEventSchema.safeParse(validEvent({ method })).success).toBe(false);
  });

  it.each([
    'event_id',
    'type',
    'org_id',
    'content_type',
    'content_id',
    'block_index',
    'product_id',
    'visitor_id',
    'render_mode',
    'source',
    'method',
    'occurred_at',
  ])('thiếu %s → lỗi', (field) => {
    const event = validEvent();
    delete event[field];
    expect(trackEventSchema.safeParse(event).success).toBe(false);
  });

  it.each([
    ['type lạ', { type: 'impression' }],
    ['content_type lạ', { content_type: 'collection' }],
    ['render_mode lạ', { render_mode: 'amp' }],
    ['source lạ', { source: 'popup' }],
    ['method lạ', { method: 'magic' }],
    ['org_id không phải số', { org_id: 'abc' }],
    ['product_id không phải số', { product_id: '12ab' }],
    ['product_id là số (không phải chuỗi)', { product_id: 5005 }],
    ['block_index là chuỗi', { block_index: '0' }],
    ['block_index âm', { block_index: -1 }],
    ['block_index không nguyên', { block_index: 1.5 }],
    ['quantity bằng 0', { quantity: 0 }],
    ['quantity âm', { quantity: -2 }],
    ['quantity không nguyên', { quantity: 1.5 }],
    ['quantity vượt 999', { quantity: 1000 }],
    ['variant_id sai định dạng', { variant_id: 'v-1' }],
    ['occurred_at là chuỗi', { occurred_at: '2026-12-04' }],
    ['occurred_at bằng 0', { occurred_at: 0 }],
    ['occurred_at không nguyên', { occurred_at: 1.5 }],
    ['event_id quá ngắn', { event_id: 'abc' }],
    ['event_id có ký tự lạ', { event_id: 'evt id with space' }],
    ['event_id quá dài', { event_id: 'a'.repeat(65) }],
    ['visitor_id quá ngắn', { visitor_id: 'short' }],
    ['content_id rỗng', { content_id: '' }],
    ['content_id quá dài', { content_id: 'x'.repeat(65) }],
    ['theme_family quá dài', { theme_family: 'x'.repeat(41) }],
  ])('%s → lỗi', (_name, overrides) => {
    expect(trackEventSchema.safeParse(validEvent(overrides)).success).toBe(false);
  });

  it('event_id kiểu phase 2 (click_event_id + ":a") hợp lệ', () => {
    expect(trackEventSchema.safeParse(validEvent({ event_id: 'clickEvt1234567:a' })).success).toBe(true);
  });
});

describe('trackEventsBatchSchema', () => {
  it(`tối đa ${TRACK_BATCH_MAX_EVENTS} sự kiện: 20 hợp lệ, 21 bị từ chối`, () => {
    const make = (count: number) => ({
      events: Array.from({ length: count }, (_, index) => validEvent({ event_id: `evt_${String(index).padStart(8, '0')}` })),
    });
    expect(TRACK_BATCH_MAX_EVENTS).toBe(20);
    expect(trackEventsBatchSchema.safeParse(make(20)).success).toBe(true);
    expect(trackEventsBatchSchema.safeParse(make(21)).success).toBe(false);
  });

  it('batch rỗng, thiếu events, hoặc không phải object → lỗi', () => {
    expect(trackEventsBatchSchema.safeParse({ events: [] }).success).toBe(false);
    expect(trackEventsBatchSchema.safeParse({}).success).toBe(false);
    expect(trackEventsBatchSchema.safeParse([validEvent()]).success).toBe(false);
    expect(trackEventsBatchSchema.safeParse(null).success).toBe(false);
  });

  it('một sự kiện sai thì cả batch bị từ chối', () => {
    expect(trackEventsBatchSchema.safeParse({ events: [validEvent(), validEvent({ type: 'x' })] }).success).toBe(false);
  });
});
