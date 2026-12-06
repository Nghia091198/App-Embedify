import { Window } from 'happy-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createHarness,
  type FakeFrame,
  type Harness,
  type HarnessOptions,
  mountThemeBlock,
  THEME_DECLARATION,
} from './snippetHarness';

let harness: Harness | null = null;

afterEach(async () => {
  await harness?.close();
  harness = null;
});

const VARIANT_ID = '9001000001';

function cardHtml(id: string): string {
  return `<div data-emb-product-id="${id}"><a class="card-link" href="/products/p-${id}?variant=${VARIANT_ID}">Xem</a><button type="button" data-variant-id="${VARIANT_ID}">Thêm</button></div>`;
}

function addToCart(h: Harness, frame: FakeFrame, reqId = 1, productId = '5005'): void {
  h.postFromFrame(frame, { type: 'wg-add-to-cart', reqId, variantId: VARIANT_ID, quantity: 1, title: 'Áo', productId });
}

function enabledFrame(h: Harness): FakeFrame {
  const frame = h.addFrame('0');
  h.postFromFrame(frame, { type: 'wg-config', trackingEnabled: true });
  return frame;
}

function storedKeys(h: Harness): string[] {
  const keys: string[] = [];
  for (let i = 0; i < h.win.localStorage.length; i += 1) keys.push(String(h.win.localStorage.key(i)));
  return keys;
}

describe('snippet: bật / tắt tracking', () => {
  it('chưa có cờ → không sendBeacon, không đọc / ghi localStorage wg_*', async () => {
    harness = createHarness();
    const getItem = vi.spyOn(harness.win.Storage.prototype, 'getItem');
    const setItem = vi.spyOn(harness.win.Storage.prototype, 'setItem');
    const frame = harness.addFrame();
    addToCart(harness, frame);
    harness.postFromFrame(frame, { type: 'wg-navigate', url: '/products/x', productId: '5005' });
    harness.postFromFrame(frame, { type: 'wg-product-click', productId: '5005' });
    await harness.settle();
    harness.flush();
    expect(harness.beaconCalls).toHaveLength(0);
    expect(getItem).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    expect(storedKeys(harness)).toEqual([]);
  });

  it('server báo tắt (trackingEnabled: false) → không ghi', async () => {
    harness = createHarness();
    const frame = harness.addFrame();
    harness.postFromFrame(frame, { type: 'wg-config', trackingEnabled: false });
    addToCart(harness, frame);
    await harness.settle();
    harness.flush();
    expect(harness.events()).toHaveLength(0);
    expect(storedKeys(harness)).toEqual([]);
  });

  it('frame cũ không gửi trackingEnabled → coi như tắt', async () => {
    harness = createHarness();
    const frame = harness.addFrame();
    harness.postFromFrame(frame, { type: 'wg-config', primaryColor: '#123456' });
    addToCart(harness, frame);
    await harness.settle();
    harness.flush();
    expect(harness.events()).toHaveLength(0);
  });

  it('chế độ theme: cờ tracking_enabled = false trong /api/widget/blocks → không ghi', async () => {
    harness = await mountThemeBlock({ trackingFlag: false, cardHtml });
    harness.click(harness.doc.querySelector('.card-link') as Element);
    harness.flush();
    expect(harness.events()).toHaveLength(0);
  });

  it('chế độ theme: server cũ không trả cờ → không ghi', async () => {
    harness = await mountThemeBlock({ trackingFlag: undefined, cardHtml });
    harness.click(harness.doc.querySelector('.card-link') as Element);
    harness.flush();
    expect(harness.events()).toHaveLength(0);
  });

  it('cờ đến từ dữ liệu public đã tải sẵn: không có request thêm chỉ để hỏi cờ', async () => {
    harness = await mountThemeBlock({ cardHtml });
    const urls = harness.fetchCalls.map((call) => call.url);
    expect(urls.filter((url) => url.includes('/api/widget/blocks'))).toHaveLength(1);
    expect(urls.every((url) => !url.includes('tracking'))).toBe(true);
  });
});

describe('snippet: bỏ qua đúng điều kiện', () => {
  it('navigator.webdriver = true → không ghi', async () => {
    harness = createHarness({ webdriver: true });
    const frame = enabledFrame(harness);
    harness.postFromFrame(frame, { type: 'wg-product-click', productId: '5005' });
    addToCart(harness, frame);
    await harness.settle();
    harness.flush();
    expect(harness.beaconCalls).toHaveLength(0);
    expect(storedKeys(harness)).toEqual([]);
  });

  it('document.prerendering = true → không ghi', async () => {
    harness = createHarness();
    Object.defineProperty(harness.doc, 'prerendering', { configurable: true, value: true });
    const frame = enabledFrame(harness);
    harness.postFromFrame(frame, { type: 'wg-product-click', productId: '5005' });
    expect(harness.beaconCalls).toHaveLength(0);
  });

  it('trang admin Haravan → không ghi', async () => {
    harness = createHarness({ url: 'https://shop.test/admin/themes' });
    const frame = enabledFrame(harness);
    harness.postFromFrame(frame, { type: 'wg-product-click', productId: '5005' });
    expect(harness.beaconCalls).toHaveLength(0);
  });

  it('localStorage ném lỗi → block vẫn chạy, không ghi, không lỗi', async () => {
    harness = createHarness({ storage: 'throws' });
    const frame = enabledFrame(harness);
    harness.postFromFrame(frame, { type: 'wg-product-click', productId: '5005' });
    addToCart(harness, frame);
    await harness.settle();
    expect(frame.source.postMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'wg-add-to-cart-success' }), '*');
    expect(harness.beaconCalls).toHaveLength(0);
  });

  it('product_id không hợp lệ → không ghi', async () => {
    harness = createHarness();
    const frame = enabledFrame(harness);
    harness.postFromFrame(frame, { type: 'wg-product-click', productId: 'abc' });
    harness.postFromFrame(frame, { type: 'wg-product-click', productId: '' });
    harness.postFromFrame(frame, { type: 'wg-product-click' });
    expect(harness.beaconCalls).toHaveLength(0);
  });
});

describe('snippet: gửi sự kiện', () => {
  it('không có sendBeacon → dùng fetch keepalive kiểu text/plain, không cookie', async () => {
    harness = createHarness({ beacon: 'missing' });
    const frame = enabledFrame(harness);
    harness.postFromFrame(frame, { type: 'wg-product-click', productId: '5005' });
    const call = harness.fetchCalls.find((item) => item.url.endsWith('/api/t/events'));
    expect(call).toBeDefined();
    expect(call?.init).toMatchObject({
      method: 'POST',
      keepalive: true,
      credentials: 'omit',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    });
    expect(JSON.parse(String(call?.init?.body)).events).toHaveLength(1);
  });

  it('sendBeacon trả false → dự phòng bằng fetch', async () => {
    harness = createHarness({ beacon: 'fails' });
    const frame = enabledFrame(harness);
    harness.postFromFrame(frame, { type: 'wg-product-click', productId: '5005' });
    expect(harness.beaconCalls).toHaveLength(1);
    expect(harness.fetchCalls.some((item) => item.url.endsWith('/api/t/events'))).toBe(true);
  });

  it('gom sự kiện: pagehide gửi hàng đợi; visibilitychange → hidden cũng gửi', async () => {
    harness = createHarness();
    const frame = enabledFrame(harness);
    addToCart(harness, frame, 1);
    await harness.settle();
    expect(harness.beaconCalls).toHaveLength(0);
    Object.defineProperty(harness.doc, 'visibilityState', { configurable: true, value: 'hidden' });
    harness.dispatch(harness.doc, new harness.win.Event('visibilitychange'));
    expect(harness.beaconCalls).toHaveLength(1);
    harness.flush();
    expect(harness.beaconCalls).toHaveLength(1);
  });

  it('25 sự kiện → mỗi lần gửi tối đa 20 (20 + 5)', async () => {
    harness = createHarness();
    const frame = enabledFrame(harness);
    for (let i = 1; i <= 25; i += 1) addToCart(harness, frame, i, String(5000 + i));
    await harness.settle();
    harness.flush();
    const sizes = harness.beaconCalls.map((call) => (JSON.parse(call.body) as { events: unknown[] }).events.length);
    expect(sizes.every((size) => size <= 20)).toBe(true);
    expect(sizes.reduce((sum, size) => sum + size, 0)).toBe(25);
    const ids = harness.events().map((event) => event.event_id);
    expect(new Set(ids).size).toBe(25);
  });

  it('visitor_id lưu ở wg_vid, dùng lại giữa các sự kiện và theo giá trị có sẵn', async () => {
    harness = createHarness();
    harness.win.localStorage.setItem('wg_vid', 'existingVisitor123');
    const frame = enabledFrame(harness);
    harness.postFromFrame(frame, { type: 'wg-product-click', productId: '5005' });
    harness.advance(5_000);
    harness.postFromFrame(frame, { type: 'wg-product-click', productId: '5006' });
    expect(harness.events().map((event) => event.visitor_id)).toEqual(['existingVisitor123', 'existingVisitor123']);

    const fresh = createHarness();
    const freshFrame = enabledFrame(fresh);
    fresh.postFromFrame(freshFrame, { type: 'wg-product-click', productId: '5005' });
    expect(fresh.events()[0]?.visitor_id).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
    expect(fresh.win.localStorage.getItem('wg_vid')).toBe(fresh.events()[0]?.visitor_id);
    await fresh.close();
  });
});

describe('snippet: bất biến SEO', () => {
  async function exercise(h: Harness): Promise<void> {
    const link = h.doc.querySelector('.card-link') as Element;
    h.click(link);
    h.advance(2_000);
    h.click(link, { ctrlKey: true });
    h.advance(2_000);
    h.auxclick(link, 1);
    h.click(h.doc.querySelector('button') as Element);
    h.dispatch(h.doc, new h.win.CustomEvent('cart:added', { detail: { variantId: VARIANT_ID }, bubbles: true }));
    h.flush();
    await h.settle();
  }

  it('href của mọi link trong block không đổi; URL trang không có ?wg hay #', async () => {
    harness = await mountThemeBlock({ cardHtml });
    const hrefs = () => [...harness!.doc.querySelectorAll('.emb-theme-block a')].map((a) => a.getAttribute('href'));
    const before = hrefs();
    expect(before.length).toBeGreaterThan(0);
    await exercise(harness);
    expect(hrefs()).toEqual(before);
    expect(harness.win.location.href).toBe(`https://shop.test/products/p-1001?variant=${VARIANT_ID}`);
    expect(harness.win.location.href).not.toMatch(/[?&]wg|#/);
    expect(harness.events().length).toBeGreaterThan(0);
  });

  it('không thêm query / fragment vào địa chỉ chuyển trang từ iframe', async () => {
    harness = createHarness();
    const frame = enabledFrame(harness);
    harness.postFromFrame(frame, { type: 'wg-navigate', url: 'https://shop.test/products/ao-thun', productId: '5005' });
    expect(harness.win.location.href).toBe('https://shop.test/products/ao-thun');
  });

  it('không thêm thẻ, thuộc tính data-* hay id nào vào khối theme', async () => {
    harness = await mountThemeBlock({ cardHtml });
    const html = () => (harness!.doc.querySelector('.emb-theme-block') as Element).outerHTML;
    const before = html();
    await exercise(harness);
    expect(html()).toBe(before);
  });
});

describe('snippet: bất biến giỏ hàng (chỉ nghe)', () => {
  it('fetch / XMLHttpRequest vẫn là bản gốc sau khi snippet chạy và sau mọi thao tác', async () => {
    harness = await mountThemeBlock({ cardHtml });
    const pristine = new Window();
    const xhrBefore = {
      open: harness.win.XMLHttpRequest.prototype.open,
      send: harness.win.XMLHttpRequest.prototype.send,
    };
    const fetchBefore = harness.win.fetch;
    harness.click(harness.doc.querySelector('.card-link') as Element);
    harness.click(harness.doc.querySelector('button') as Element);
    harness.dispatch(harness.doc, new harness.win.CustomEvent('cart:added', { detail: { variantId: VARIANT_ID }, bubbles: true }));
    harness.flush();
    expect(harness.win.fetch).toBe(fetchBefore);
    expect(harness.win.XMLHttpRequest.prototype.open).toBe(xhrBefore.open);
    expect(harness.win.XMLHttpRequest.prototype.send).toBe(xhrBefore.send);
    expect(harness.win.XMLHttpRequest.prototype.open.toString()).toBe(pristine.XMLHttpRequest.prototype.open.toString());
    expect(harness.win.XMLHttpRequest.prototype.send.toString()).toBe(pristine.XMLHttpRequest.prototype.send.toString());
    await pristine.happyDOM.close();
  });

  it('tracking không gọi /cart/add.js, /cart/change.js, /cart/update.js, /cart.js', async () => {
    harness = await mountThemeBlock({ cardHtml });
    harness.click(harness.doc.querySelector('.card-link') as Element);
    harness.click(harness.doc.querySelector('button') as Element);
    harness.dispatch(harness.doc, new harness.win.CustomEvent('cart:added', { detail: { variantId: VARIANT_ID }, bubbles: true }));
    harness.auxclick(harness.doc.querySelector('.card-link') as Element, 1);
    harness.flush();
    await harness.settle();
    expect(harness.events().length).toBeGreaterThan(0);
    const cartUrls = harness.fetchCalls.map((call) => call.url).filter((url) => /\/cart(\.js|\/)/.test(url));
    expect(cartUrls).toEqual([]);
  });

  it('listener của tracking không chặn sự kiện của theme (không defaultPrevented)', async () => {
    harness = await mountThemeBlock({ cardHtml });
    const link = harness.doc.querySelector('.card-link') as Element;
    const button = harness.doc.querySelector('button') as Element;
    expect(harness.click(link).defaultPrevented).toBe(false);
    expect(harness.click(button).defaultPrevented).toBe(false);
    expect(harness.auxclick(link, 1).defaultPrevented).toBe(false);
    const cartEvent = new harness.win.CustomEvent('cart:added', { detail: { variantId: VARIANT_ID }, bubbles: true, cancelable: true });
    harness.dispatch(harness.doc, cartEvent);
    expect(cartEvent.defaultPrevented).toBe(false);
  });

  it('tracking không chen ngang luồng thêm giỏ: kết quả giống hệt khi tắt', async () => {
    const run = async (options: HarnessOptions, enable: boolean) => {
      const h = createHarness(options);
      const frame = h.addFrame();
      if (enable) h.postFromFrame(frame, { type: 'wg-config', trackingEnabled: true });
      addToCart(h, frame);
      await h.settle();
      const replies = frame.source.postMessage.mock.calls.map((call) => (call[0] as { type: string }).type);
      const cartRequests = h.fetchCalls.filter((call) => call.url.includes('/cart/add.js')).length;
      await h.close();
      return { replies, cartRequests };
    };
    expect(await run({}, true)).toEqual(await run({}, false));
    expect(await run({ cartAddOk: false }, true)).toEqual(await run({ cartAddOk: false }, false));
    expect(
      await run({ themeDeclaration: THEME_DECLARATION }, true),
    ).toEqual(await run({ themeDeclaration: THEME_DECLARATION }, false));
  });
});
