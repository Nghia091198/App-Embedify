import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ApiRoute } from '@/shared/constants/apiRoutes';
import {
  TRACK_BATCH_MAX_EVENTS,
  TRACK_BODY_MAX_BYTES,
  TRACK_CLICK_DEDUPE_MS,
  TRACK_INTENT_MAX,
  TRACK_INTENT_VARIANT_WINDOW_MS,
  TRACK_INTENT_WINDOW_MS,
  TRACK_RATE_LIMIT_REQUESTS,
  TRACK_RATE_LIMIT_WINDOW_MS,
  TRACK_VISITOR_STORAGE_KEY,
  TrackEventType,
  TrackMethod,
  TrackRenderMode,
  TrackSource,
} from '@/shared/constants/tracking';

const snippet = readFileSync(resolve(__dirname, '../../../public/widget-snippet.js'), 'utf8');
const frame = readFileSync(resolve(__dirname, '../../../public/widget-frame.html'), 'utf8');

function snippetNumber(name: string): number {
  const match = new RegExp(`var ${name} = (\\d+);`).exec(snippet);
  if (!match) throw new Error(`Snippet thiếu hằng số ${name}`);
  return Number(match[1]);
}

function snippetString(name: string): string {
  const match = new RegExp(`var ${name} = '([^']*)';`).exec(snippet);
  if (!match) throw new Error(`Snippet thiếu hằng số ${name}`);
  return match[1] ?? '';
}

describe('hằng số tracking — hợp đồng bên ngoài', () => {
  it('giá trị khoá', () => {
    expect(TrackEventType).toEqual({ ProductClick: 'product_click', AtcDirect: 'atc_direct', AtcAssisted: 'atc_assisted' });
    expect(TrackSource).toEqual({ Block: 'block', Quickview: 'quickview' });
    expect(TrackMethod).toEqual({ Direct: 'direct', CartDiff: 'cart_diff', FormSubmit: 'form_submit', CartEvent: 'cart_event' });
    expect(TrackRenderMode).toEqual({ Iframe: 'iframe', Theme: 'theme' });
    expect(TRACK_BATCH_MAX_EVENTS).toBe(20);
    expect(TRACK_BODY_MAX_BYTES).toBe(16 * 1024);
    expect(TRACK_RATE_LIMIT_REQUESTS).toBe(600);
    expect(TRACK_RATE_LIMIT_WINDOW_MS).toBe(60_000);
    expect(TRACK_INTENT_WINDOW_MS).toBe(10_000);
    expect(TRACK_INTENT_VARIANT_WINDOW_MS).toBe(60_000);
    expect(TRACK_VISITOR_STORAGE_KEY).toBe('wg_vid');
    expect(ApiRoute.TrackEvents).toBe('/api/t/events');
  });

  it('snippet lặp lại đúng các hằng số dùng chung', () => {
    expect(snippetNumber('WG_TRACK_BATCH_MAX')).toBe(TRACK_BATCH_MAX_EVENTS);
    expect(snippetNumber('WG_TRACK_CLICK_DEDUPE_MS')).toBe(TRACK_CLICK_DEDUPE_MS);
    expect(snippetNumber('WG_TRACK_INTENT_MS')).toBe(TRACK_INTENT_WINDOW_MS);
    expect(snippetNumber('WG_TRACK_INTENT_VARIANT_MS')).toBe(TRACK_INTENT_VARIANT_WINDOW_MS);
    expect(snippetNumber('WG_TRACK_INTENT_MAX')).toBe(TRACK_INTENT_MAX);
    expect(snippetString('WG_TRACK_VISITOR_KEY')).toBe(TRACK_VISITOR_STORAGE_KEY);
    expect(snippetString('WG_TRACK_PATH')).toBe(ApiRoute.TrackEvents);
  });

  it('giá trị enum snippet gửi lên nằm trong enum dùng chung', () => {
    const typeValues = Object.values(TrackEventType) as string[];
    for (const value of ['product_click', 'atc_direct']) expect(typeValues).toContain(value);
    expect(Object.values(TrackSource)).toEqual(expect.arrayContaining(['block', 'quickview']));
    expect(Object.values(TrackRenderMode)).toEqual(expect.arrayContaining(['iframe', 'theme']));
    expect(Object.values(TrackMethod)).toContain('direct');
  });
});

describe('widget-frame.html — phần tracking (chỉ thêm)', () => {
  it('gửi cờ, productId và tin wg-product-click lên snippet', () => {
    expect(frame).toContain('trackingEnabled: cfg.tracking_enabled === true');
    expect(frame).toContain('productId: trackProductId');
    expect(frame).toContain("type: 'wg-navigate', url: href, productId: navProductId");
    expect(frame).toContain("type: 'wg-product-click'");
  });

  it('listener chuột giữa chỉ nghe: passive, không preventDefault / stopPropagation', () => {
    const start = frame.indexOf("document.addEventListener('auxclick'");
    expect(start).toBeGreaterThan(-1);
    const end = frame.indexOf('</script>', start);
    const body = frame.slice(start, end);
    expect(body).toContain('passive: true');
    expect(body).not.toContain('preventDefault');
    expect(body).not.toContain('stopPropagation');
  });

  it('vẫn gọi đúng ApiRoute.WidgetBlocks và không gọi /api/t/events (snippet mới là bên gửi)', () => {
    expect(frame).toContain(ApiRoute.WidgetBlocks);
    expect(frame).not.toContain(ApiRoute.TrackEvents);
  });
});
