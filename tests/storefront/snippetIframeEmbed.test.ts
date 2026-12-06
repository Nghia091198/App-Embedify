import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { encodeHaravanWidgetEmbedPayload, WG_EMBED_COMMENT_PREFIX } from '@/shared/lib/haravanWidgetPlaceholder.js';
import { createHarness, type FakeFrame, type Harness } from './snippetTracking/snippetHarness';

const PLACEHOLDER_CLASS = 'wg-block-placeholder';
const APP = 'https://app.test';

let harness: Harness | null = null;

function mount(bodyHtml: string): Harness {
  harness = createHarness({ bodyHtml });
  return harness;
}

function embedComment(payload: Parameters<typeof encodeHaravanWidgetEmbedPayload>[0]): string {
  return `<!--${WG_EMBED_COMMENT_PREFIX}${encodeHaravanWidgetEmbedPayload(payload)}-->`;
}

function embedIframes(h: Harness): HTMLIFrameElement[] {
  return Array.from(h.doc.querySelectorAll<HTMLIFrameElement>('iframe[src*="widget-frame.html"]'));
}

function onlyIframe(h: Harness): HTMLIFrameElement {
  const list = embedIframes(h);
  expect(list).toHaveLength(1);
  return list[0]!;
}

function frameOf(iframe: HTMLIFrameElement): FakeFrame {
  const source = { postMessage: vi.fn() };
  Object.defineProperty(iframe, 'contentWindow', { configurable: true, value: source });
  return { iframe, source };
}

function paramsOf(iframe: HTMLIFrameElement): URLSearchParams {
  return new URL(iframe.getAttribute('src') ?? '').searchParams;
}

afterEach(async () => {
  await harness?.close();
  harness = null;
});

describe('widget-snippet: doc cau hinh embed', () => {
  it('doc truc tiep thuoc tinh data-wg-* cua placeholder', () => {
    const h = mount(
      `<img class="${PLACEHOLDER_CLASS}" data-wg-app="${APP}/" data-wg-ct="article" data-wg-cid="1" data-wg-org="o1" data-wg-block="0" data-wg-bid="b7" />`,
    );
    const iframe = onlyIframe(h);
    expect(iframe.getAttribute('src')?.startsWith(`${APP}/widget-frame.html?`)).toBe(true);
    const params = paramsOf(iframe);
    expect(params.get('app')).toBe(APP);
    expect(params.get('ct')).toBe('article');
    expect(params.get('cid')).toBe('1');
    expect(params.get('org')).toBe('o1');
    expect(params.get('bi')).toBe('0');
    expect(params.get('bid')).toBe('b7');
    expect(params.get('ctx')).toBe('storefront');
  });

  it('comment embed la previousSibling cua img', () => {
    const h = mount(
      `${embedComment({ app: APP, org: 'o1', ct: 'page', cid: 'c1', bi: 2 })}<img class="${PLACEHOLDER_CLASS}" />`,
    );
    const params = paramsOf(onlyIframe(h));
    expect(params.get('ct')).toBe('page');
    expect(params.get('cid')).toBe('c1');
    expect(params.get('bi')).toBe('2');
    expect(params.get('org')).toBe('o1');
  });

  it('comment embed nam ngoai the p boc img (Haravan)', () => {
    const h = mount(
      `<!--wg:iframe-widget:0-->${embedComment({ app: 'https://shop.app', org: 'org9', ct: 'article', cid: 'art1', bi: 0, bid: 'blog1' })}<p><img class="${PLACEHOLDER_CLASS} wg-ph-skin" /></p><!--/wg:iframe-widget:0-->`,
    );
    const params = paramsOf(onlyIframe(h));
    expect(params.get('app')).toBe('https://shop.app');
    expect(params.get('org')).toBe('org9');
    expect(params.get('ct')).toBe('article');
    expect(params.get('cid')).toBe('art1');
    expect(params.get('bid')).toBe('blog1');
  });

  it('leo len tu img long trong p de tim comment embed', () => {
    const h = mount(
      `${embedComment({ app: 'https://a.test', org: 'o', ct: 'product', cid: 'p1', bi: 1 })}<p><span></span><img class="${PLACEHOLDER_CLASS}" /></p>`,
    );
    expect(paramsOf(onlyIframe(h)).get('ct')).toBe('product');
  });

  it('chap nhan bi la chuoi so trong payload', () => {
    const h = mount(
      `${embedComment({ app: APP, org: 'o', ct: 'page', cid: '1', bi: '0' as unknown as number })}<img class="${PLACEHOLDER_CLASS}" />`,
    );
    expect(paramsOf(onlyIframe(h)).get('bi')).toBe('0');
  });

  it('placeholder khong co cau hinh thi khong tao iframe', () => {
    const h = mount(`<img class="${PLACEHOLDER_CLASS}" />`);
    expect(embedIframes(h)).toHaveLength(0);
  });

  it('comment sai tien to hoac payload hong thi bo qua', () => {
    const h = mount(`<!--wg:embed:v1:@@@--><img class="${PLACEHOLDER_CLASS}" />`);
    expect(embedIframes(h)).toHaveLength(0);
  });
});

describe('widget-snippet: gan iframe tai cho placeholder', () => {
  const body = `<main><img class="${PLACEHOLDER_CLASS}" data-wg-app="${APP}" data-wg-ct="article" data-wg-cid="1" data-wg-org="o1" data-wg-block="0" /></main>`;

  it('iframe cho nam truoc placeholder, an, cao 1px, khong fixed offscreen', () => {
    const h = mount(body);
    const iframe = onlyIframe(h);
    const css = iframe.style.cssText.replace(/\s+/g, '');
    expect(css).toContain('height:1px');
    expect(css).toContain('opacity:0');
    expect(css).toContain('pointer-events:none');
    expect(css).not.toMatch(/position:fixed/);
    expect(iframe.nextElementSibling?.classList.contains(PLACEHOLDER_CLASS)).toBe(true);
  });

  it('placeholder bi an khoi layout', () => {
    const h = mount(body);
    const placeholder = h.doc.querySelector(`.${PLACEHOLDER_CLASS}`) as HTMLElement;
    expect(placeholder.style.cssText.replace(/\s+/g, '')).toContain('display:none');
  });

  it('iframe thuong tren body khong bi don', () => {
    const h = mount(`<iframe src="${APP}/widget-frame.html?app=${APP}" style="width:100%;display:block;"></iframe>`);
    const win = h.win as unknown as { wgForceInject: () => void };
    win.wgForceInject();
    expect(embedIframes(h)).toHaveLength(1);
  });
});

describe('widget-snippet: chieu cao iframe tu tin nhan cua frame', () => {
  const body = `<main><img class="${PLACEHOLDER_CLASS}" data-wg-app="${APP}" data-wg-ct="article" data-wg-cid="1" data-wg-org="o1" data-wg-block="0" /></main>`;

  function mountWithFrame(): { h: Harness; frame: FakeFrame } {
    const h = mount(body);
    return { h, frame: frameOf(onlyIframe(h)) };
  }

  it('wg-widget-frame-resize hien iframe voi chieu cao that va go placeholder', () => {
    const { h, frame } = mountWithFrame();
    h.postFromFrame(frame, { type: 'wg-widget-frame-resize', height: 440 });
    expect(frame.iframe.style.height).toBe('440px');
    expect(frame.iframe.style.opacity).toBe('1');
    expect(h.doc.querySelector(`.${PLACEHOLDER_CLASS}`)).toBeNull();
  });

  it('wg-resize (cu) lam tron xuong', () => {
    const { h, frame } = mountWithFrame();
    h.postFromFrame(frame, { type: 'wg-resize', height: 300.9 });
    expect(frame.iframe.style.height).toBe('300px');
  });

  it('chieu cao nho van duoc ap dung nguyen gia tri', () => {
    const { h, frame } = mountWithFrame();
    h.postFromFrame(frame, { type: 'wg-widget-frame-resize', height: 10 });
    expect(frame.iframe.style.height).toBe('10px');
  });

  it('sau khi hien, tin resize tiep theo doi chieu cao', () => {
    const { h, frame } = mountWithFrame();
    h.postFromFrame(frame, { type: 'wg-widget-frame-resize', height: 200 });
    h.postFromFrame(frame, { type: 'wg-widget-frame-resize', height: 360 });
    expect(frame.iframe.style.height).toBe('360px');
  });

  it('tu choi payload la: iframe van o trang thai cho', () => {
    const { h, frame } = mountWithFrame();
    h.postFromFrame(frame, { type: 'other', height: 100 });
    h.postFromFrame(frame, { type: 'wg-resize', height: 'x' });
    h.postFromFrame(frame, { type: 'wg-resize', height: 0 });
    h.postFromFrame(frame, { type: 'wg-resize', height: null });
    expect(frame.iframe.style.height).toBe('1px');
    expect(frame.iframe.style.opacity).toBe('0');
    expect(h.doc.querySelector(`.${PLACEHOLDER_CLASS}`)).not.toBeNull();
  });

  it('bo qua tin tu nguon khac origin', () => {
    const { h } = mountWithFrame();
    h.postFromStranger({ type: 'wg-resize', height: 500 });
    expect(onlyIframe(h).style.height).toBe('1px');
  });
});

describe('widget-frame.html: do chieu cao noi dung', () => {
  const frameHtml = readFileSync(resolve(__dirname, '../../public/widget-frame.html'), 'utf8');

  it('lay max scrollHeight cua root, documentElement, body va toi thieu 80', () => {
    const start = frameHtml.indexOf('function measureHeight(');
    expect(start).toBeGreaterThan(-1);
    const body = frameHtml.slice(start, start + 600);
    expect(body).toContain('document.documentElement.scrollHeight');
    expect(body).toContain('document.body.scrollHeight');
    expect(body).toContain('Math.ceil(Math.max.apply(null, candidates.concat([80])))');
  });
});
