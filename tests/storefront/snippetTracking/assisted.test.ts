import { afterEach, describe, expect, it } from 'vitest';
import {
  APP_ORIGIN,
  type CartItem,
  createHarness,
  type FakeFrame,
  type Harness,
  type HarnessOptions,
  mountThemeBlock,
  START_TIME_MS,
  type TrackedEvent,
} from './snippetHarness';

const PRODUCT = '1001';
const VARIANT_A = '1001001';
const VARIANT_B = '1001002';
const HANDLE = 'item-1001';
const PRODUCT_URL = `https://shop.test/products/${HANDLE}`;
const IFRAME_PRODUCT = '5005';
const IFRAME_VARIANT = '5005001';
const IFRAME_HANDLE = 'ao-thun';
const IFRAME_URL = `https://shop.test/products/${IFRAME_HANDLE}`;
const CART_GAP_MS = 2100;
const DAY_MS = 24 * 60 * 60 * 1000;
const PENDING_KEY = 'wg_pending';
const EVENT_ID_RE = /^[A-Za-z0-9_:-]{8,64}$/;

const opened: Harness[] = [];

afterEach(async () => {
  while (opened.length) await opened.pop()?.close();
});

function track(harness: Harness): Harness {
  opened.push(harness);
  return harness;
}

function cardHtml(id: string): string {
  return `<div data-emb-product-id="${id}" data-variant-ids="${id}001,${id}002"><a class="card-link" href="/products/item-${id}"><img alt="" src="/i.png"></a><button type="button" class="card-add">Thêm</button></div>`;
}

function line(productId: string, variantId: string, quantity: number): CartItem {
  return { product_id: Number(productId), variant_id: Number(variantId), quantity };
}

async function themeShop(options: HarnessOptions = {}): Promise<Harness> {
  return track(await mountThemeBlock({ cardHtml, ...options }));
}

function clickProduct(harness: Harness, index = 0): void {
  harness.click(harness.doc.querySelectorAll('.card-link')[index] as Element);
}

async function openPage(previous: Harness, options: HarnessOptions = {}): Promise<Harness> {
  const page = track(
    createHarness({ url: PRODUCT_URL, storageSeed: previous.storageDump(), ...options }),
  );
  await page.settle();
  return page;
}

async function trigger(harness: Harness): Promise<void> {
  harness.advance(CART_GAP_MS);
  harness.dispatch(harness.doc, new harness.win.Event('visibilitychange'));
  await harness.settle();
}

function pending(harness: Harness): Array<Record<string, unknown>> {
  const raw = harness.storageDump()[PENDING_KEY];
  return raw ? (JSON.parse(raw) as Array<Record<string, unknown>>) : [];
}

function assisted(harness: Harness): TrackedEvent[] {
  return harness.events().filter((event) => event.type === 'atc_assisted');
}

function cartAdded(harness: Harness, detail: Record<string, unknown>): CustomEvent {
  const event = new harness.win.CustomEvent('cart:added', { detail, bubbles: true, cancelable: true }) as unknown as CustomEvent;
  harness.dispatch(harness.doc, event);
  return event;
}

function enabledFrame(harness: Harness, blockIndex = '0'): FakeFrame {
  const frame = harness.addFrame(blockIndex);
  harness.postFromFrame(frame, { type: 'wg-config', trackingEnabled: true });
  return frame;
}

function frameNavigate(harness: Harness, frame: FakeFrame, variantIds: string[] = [IFRAME_VARIANT]): void {
  harness.postFromFrame(frame, {
    type: 'wg-navigate',
    url: IFRAME_URL,
    productId: IFRAME_PRODUCT,
    variantIds,
  });
}

async function clickedInTheme(): Promise<{ shop: Harness; clickId: string }> {
  const shop = await themeShop();
  clickProduct(shop);
  shop.flush();
  const clickId = shop.events().find((event) => event.type === 'product_click')?.event_id ?? '';
  return { shop, clickId };
}

describe('mục chờ: lưu khi bấm', () => {
  it('thẻ theme: lưu đủ clickId, sản phẩm, handle, variant, app, dữ liệu block, giờ bấm, baseline chưa có', async () => {
    const { shop, clickId } = await clickedInTheme();
    const entries = pending(shop);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      clickId,
      pid: PRODUCT,
      handle: HANDLE,
      variantIds: [VARIANT_A, VARIANT_B],
      app: APP_ORIGIN,
      org: '200000883969',
      ct: 'article',
      cid: '123',
      blockIndex: '0',
      renderMode: 'theme',
      themeFamily: 'FOX',
      clickedAt: START_TIME_MS,
      baseline: null,
    });
  });

  it('iframe: mục chờ có variant_ids và app lấy từ ctx của khung', async () => {
    const shop = track(createHarness());
    frameNavigate(shop, enabledFrame(shop), [IFRAME_VARIANT, '5005002', 'rác', IFRAME_VARIANT]);
    const [entry] = pending(shop);
    expect(entry).toMatchObject({
      pid: IFRAME_PRODUCT,
      handle: IFRAME_HANDLE,
      variantIds: [IFRAME_VARIANT, '5005002'],
      app: APP_ORIGIN,
      renderMode: 'iframe',
      baseline: null,
    });
  });

  it('chuột giữa trong iframe (wg-product-click) cũng tạo mục chờ với handle từ href', async () => {
    const shop = track(createHarness());
    const frame = enabledFrame(shop);
    shop.postFromFrame(frame, { type: 'wg-product-click', productId: IFRAME_PRODUCT, url: '/products/ao-thun', variantIds: [IFRAME_VARIANT] });
    expect(pending(shop)[0]).toMatchObject({ pid: IFRAME_PRODUCT, handle: IFRAME_HANDLE, variantIds: [IFRAME_VARIANT] });
  });

  it('tracking chưa bật hoặc đã tắt: không tạo mục chờ', async () => {
    const unknown = await themeShop({ trackingFlag: undefined });
    clickProduct(unknown);
    expect(pending(unknown)).toEqual([]);
    const off = await themeShop({ trackingFlag: false });
    clickProduct(off);
    expect(pending(off)).toEqual([]);
    const frameShop = track(createHarness());
    frameNavigate(frameShop, frameShop.addFrame());
    expect(pending(frameShop)).toEqual([]);
  });

  it('cùng sản phẩm bấm hai lần trong 1 giây chỉ có một mục chờ; bấm lại sau đó thay bằng lượt mới nhất', async () => {
    const shop = await themeShop();
    clickProduct(shop);
    clickProduct(shop);
    expect(pending(shop)).toHaveLength(1);
    const first = pending(shop)[0]?.clickId;
    shop.advance(2000);
    clickProduct(shop);
    expect(pending(shop)).toHaveLength(1);
    expect(pending(shop)[0]?.clickId).not.toBe(first);
  });

  it('21 lượt bấm → còn 20 mục, bỏ mục cũ nhất', async () => {
    const ids = Array.from({ length: 21 }, (_, index) => String(2001 + index));
    const shop = await themeShop({ productIds: ids });
    for (let i = 0; i < ids.length; i += 1) clickProduct(shop, i);
    const entries = pending(shop);
    expect(entries).toHaveLength(20);
    expect(entries.map((entry) => entry.pid)).not.toContain('2001');
    expect(entries.map((entry) => entry.pid)).toContain('2021');
  });

  it('localStorage ném lỗi hoặc webdriver: không lỗi, không có mục chờ', async () => {
    const blocked = track(createHarness({ storage: 'throws' }));
    frameNavigate(blocked, enabledFrame(blocked));
    expect(blocked.events().map((event) => event.type)).toEqual([]);
    const robot = track(createHarness({ webdriver: true }));
    frameNavigate(robot, enabledFrame(robot));
    expect(pending(robot)).toEqual([]);
  });
});

describe('cart_diff: so giỏ', () => {
  it('bấm → sang trang sản phẩm (không có block) → baseline → giỏ tăng → đúng 1 assisted: đúng block, click_event_id, app', async () => {
    const { shop, clickId } = await clickedInTheme();
    const page = await openPage(shop);
    expect(page.cartReads()).toBe(1);
    expect(pending(page)[0]?.baseline).toBe(0);
    page.cart.items = [line(PRODUCT, VARIANT_A, 1)];
    await trigger(page);
    const events = assisted(page);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      event_id: `${clickId}:a`,
      type: 'atc_assisted',
      method: 'cart_diff',
      source: 'block',
      product_id: PRODUCT,
      quantity: 1,
      org_id: '200000883969',
      content_type: 'article',
      content_id: '123',
      block_index: 0,
      render_mode: 'theme',
      theme_family: 'FOX',
    });
    expect(events[0]?.event_id).toMatch(EVENT_ID_RE);
    expect(page.beaconCalls[0]?.url).toBe(`${APP_ORIGIN}/api/t/events`);
    expect(pending(page)).toEqual([]);
    page.cart.items = [line(PRODUCT, VARIANT_A, 3)];
    await trigger(page);
    expect(assisted(page)).toHaveLength(1);
  });

  it('đã có 2 cái trong giỏ trước khi bấm → thêm 1 mới tính, số lượng là phần tăng', async () => {
    const { shop } = await clickedInTheme();
    const page = await openPage(shop, { cartItems: [line(PRODUCT, VARIANT_A, 2)] });
    expect(pending(page)[0]?.baseline).toBe(2);
    await trigger(page);
    expect(assisted(page)).toHaveLength(0);
    page.cart.items = [line(PRODUCT, VARIANT_A, 4)];
    await trigger(page);
    expect(assisted(page)[0]?.quantity).toBe(2);
  });

  it('giảm rồi tăng lại về mức cũ → không assisted', async () => {
    const { shop } = await clickedInTheme();
    const page = await openPage(shop, { cartItems: [line(PRODUCT, VARIANT_A, 2)] });
    page.cart.items = [line(PRODUCT, VARIANT_A, 1)];
    await trigger(page);
    page.cart.items = [line(PRODUCT, VARIANT_A, 2)];
    await trigger(page);
    expect(assisted(page)).toHaveLength(0);
    expect(pending(page)).toHaveLength(1);
  });

  it('thêm sản phẩm khác → không assisted; cộng mọi biến thể của sản phẩm đã bấm', async () => {
    const { shop } = await clickedInTheme();
    const page = await openPage(shop);
    page.cart.items = [line('9009', '9009001', 1)];
    await trigger(page);
    expect(assisted(page)).toHaveLength(0);
    page.cart.items = [line(PRODUCT, VARIANT_A, 1), line(PRODUCT, VARIANT_B, 1)];
    await trigger(page);
    expect(assisted(page)[0]?.quantity).toBe(2);
  });

  it('hai block cùng sản phẩm → tính cho block bấm sau', async () => {
    const shop = track(createHarness());
    const first = enabledFrame(shop, '0');
    const second = shop.addFrame('1');
    for (const frame of [first, second]) {
      shop.postFromFrame(frame, { type: 'wg-product-click', productId: IFRAME_PRODUCT, url: IFRAME_URL, variantIds: [IFRAME_VARIANT] });
    }
    shop.flush();
    const clicks = shop.events().filter((event) => event.type === 'product_click');
    expect(clicks.map((event) => event.block_index)).toEqual([0, 1]);
    expect(pending(shop)).toHaveLength(1);
    const page = await openPage(shop, { url: IFRAME_URL });
    page.cart.items = [line(IFRAME_PRODUCT, IFRAME_VARIANT, 1)];
    await trigger(page);
    expect(assisted(page)).toHaveLength(1);
    expect(assisted(page)[0]).toMatchObject({ block_index: 1, event_id: `${clicks[1]?.event_id}:a`, render_mode: 'iframe' });
  });

  it('quá 24 giờ → không assisted, mục chờ bị dọn, không đọc /cart.js', async () => {
    const { shop } = await clickedInTheme();
    const stale = await openPage(shop, { startTimeMs: START_TIME_MS + DAY_MS + 1, cartItems: [] });
    expect(pending(stale)).toEqual([]);
    expect(stale.cartReads()).toBe(0);
    stale.cart.items = [line(PRODUCT, VARIANT_A, 1)];
    await trigger(stale);
    expect(assisted(stale)).toHaveLength(0);
    expect(stale.beaconCalls).toHaveLength(0);
  });

  it('chưa đủ 24 giờ vẫn còn hiệu lực', async () => {
    const { shop } = await clickedInTheme();
    const page = await openPage(shop, { startTimeMs: START_TIME_MS + DAY_MS - 10_000 });
    expect(pending(page)).toHaveLength(1);
    page.cart.items = [line(PRODUCT, VARIANT_A, 1)];
    await trigger(page);
    expect(assisted(page)).toHaveLength(1);
  });

  it('atc_direct rồi cùng sản phẩm tăng trong giỏ → không assisted (mục chờ bị xoá)', async () => {
    const shop = await themeShop();
    clickProduct(shop);
    expect(pending(shop)).toHaveLength(1);
    shop.click(shop.doc.querySelector('.card-add') as Element);
    cartAdded(shop, { variantId: VARIANT_A, quantity: 1 });
    expect(pending(shop)).toEqual([]);
    shop.cart.items = [line(PRODUCT, VARIANT_A, 1)];
    await trigger(shop);
    shop.flush();
    expect(shop.events().map((event) => event.type)).toEqual(['product_click', 'atc_direct']);
    expect(shop.cartReads()).toBe(0);
  });

  it('iframe: thêm giỏ trực tiếp từ block cũng xoá mục chờ, cart:added do theme phát cùng lúc không thành assisted', async () => {
    const shop = track(createHarness());
    const frame = enabledFrame(shop);
    frameNavigate(shop, frame);
    expect(pending(shop)).toHaveLength(1);
    shop.postFromFrame(frame, { type: 'wg-add-to-cart', reqId: 1, variantId: IFRAME_VARIANT, quantity: 1, title: 'Áo', productId: IFRAME_PRODUCT });
    cartAdded(shop, { variantId: IFRAME_VARIANT, quantity: 1 });
    await shop.settle();
    shop.flush();
    expect(assisted(shop)).toHaveLength(0);
    expect(shop.events().map((event) => event.type)).toEqual(['product_click', 'atc_direct']);
    expect(pending(shop)).toEqual([]);
  });
});

describe('cart_event: cart:added', () => {
  async function onProductPage(): Promise<{ page: Harness; clickId: string }> {
    const shop = track(createHarness());
    frameNavigate(shop, enabledFrame(shop));
    shop.flush();
    const clickId = shop.events()[0]?.event_id ?? '';
    const page = await openPage(shop, { url: IFRAME_URL });
    return { page, clickId };
  }

  it('cart:added { variantId, quantity, buyNow: true } khớp variant → assisted cart_event gửi ngay, trước khi đọc /cart.js', async () => {
    const { page, clickId } = await onProductPage();
    const readsBefore = page.cartReads();
    cartAdded(page, { variantId: IFRAME_VARIANT, quantity: 2, buyNow: true });
    const events = assisted(page);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      event_id: `${clickId}:a`,
      method: 'cart_event',
      variant_id: IFRAME_VARIANT,
      quantity: 2,
      product_id: IFRAME_PRODUCT,
      render_mode: 'iframe',
    });
    expect(page.beaconCalls.at(-1)?.url).toBe(`${APP_ORIGIN}/api/t/events`);
    expect(page.cartReads()).toBe(readsBefore);
    expect(pending(page)).toEqual([]);
  });

  it('nhận cả dạng items[] và variant_id', async () => {
    const { page } = await onProductPage();
    cartAdded(page, { items: [{ variant_id: '9999999', quantity: 1 }, { variant_id: IFRAME_VARIANT, quantity: 3 }] });
    expect(assisted(page)[0]).toMatchObject({ method: 'cart_event', variant_id: IFRAME_VARIANT, quantity: 3 });
  });

  it('cart_event rồi so giỏ thấy tăng → chỉ 1 assisted', async () => {
    const { page } = await onProductPage();
    cartAdded(page, { variantId: IFRAME_VARIANT, quantity: 1 });
    page.cart.items = [line(IFRAME_PRODUCT, IFRAME_VARIANT, 1)];
    const readsAfterEvent = page.cartReads();
    await trigger(page);
    await trigger(page);
    expect(assisted(page)).toHaveLength(1);
    expect(page.cartReads()).toBe(readsAfterEvent);
  });

  it('so giỏ đang chạy dở khi cart_event tới → vẫn chỉ 1 assisted', async () => {
    const { page } = await onProductPage();
    page.cart.items = [line(IFRAME_PRODUCT, IFRAME_VARIANT, 1)];
    page.advance(CART_GAP_MS);
    page.dispatch(page.doc, new page.win.Event('visibilitychange'));
    cartAdded(page, { variantId: IFRAME_VARIANT, quantity: 1 });
    await page.settle();
    expect(assisted(page)).toHaveLength(1);
    expect(assisted(page)[0]?.method).toBe('cart_event');
  });

  it('cart:added không khớp variant: so giỏ; giỏ tăng → cart_diff, giỏ không tăng → không ghi', async () => {
    const { page } = await onProductPage();
    page.advance(CART_GAP_MS);
    cartAdded(page, { variantId: '9999999', quantity: 1 });
    await page.settle();
    expect(assisted(page)).toHaveLength(0);
    expect(pending(page)).toHaveLength(1);
    page.cart.items = [line(IFRAME_PRODUCT, IFRAME_VARIANT, 1)];
    page.advance(CART_GAP_MS);
    cartAdded(page, {});
    await page.settle();
    expect(assisted(page)).toHaveLength(1);
    expect(assisted(page)[0]?.method).toBe('cart_diff');
  });

  it('cart:added không có variant (FOX phát khi giỏ đổi) và giỏ không tăng → không ghi', async () => {
    const { page } = await onProductPage();
    page.advance(CART_GAP_MS);
    cartAdded(page, { quantity: 1 });
    await page.settle();
    expect(assisted(page)).toHaveLength(0);
    expect(pending(page)).toHaveLength(1);
  });

  it('sự kiện cart:added không bị chặn (defaultPrevented = false)', async () => {
    const { page } = await onProductPage();
    expect(cartAdded(page, { variantId: IFRAME_VARIANT }).defaultPrevented).toBe(false);
  });
});

describe('form_submit', () => {
  const formHtml = `<form action="/cart/add" method="post"><input name="id" value="${IFRAME_VARIANT}"><input name="quantity" value="2"></form>`;

  async function pendingFromIframe(): Promise<Harness> {
    const shop = track(createHarness());
    frameNavigate(shop, enabledFrame(shop));
    return shop;
  }

  function submit(harness: Harness): Event {
    const event = harness.trusted(new harness.win.Event('submit', { bubbles: true, cancelable: true })) as unknown as Event;
    harness.dispatch(harness.doc.querySelector('form'), event);
    return event;
  }

  it('form /cart/add gửi đi trên đúng trang sản phẩm chờ → assisted form_submit ngay, không chặn submit', async () => {
    const shop = await pendingFromIframe();
    const page = await openPage(shop, { url: IFRAME_URL, bodyHtml: formHtml });
    const event = submit(page);
    expect(event.defaultPrevented).toBe(false);
    const events = assisted(page);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ method: 'form_submit', variant_id: IFRAME_VARIANT, quantity: 2, product_id: IFRAME_PRODUCT });
    expect(pending(page)).toEqual([]);
  });

  it('submit ở trang sản phẩm khác, hoặc form không phải /cart/add → không form_submit', async () => {
    const shop = await pendingFromIframe();
    const other = await openPage(shop, { url: 'https://shop.test/products/khac', bodyHtml: formHtml });
    submit(other);
    expect(assisted(other)).toHaveLength(0);
    const search = await openPage(shop, { url: IFRAME_URL, bodyHtml: '<form action="/search"><input name="q"></form>' });
    submit(search);
    expect(assisted(search)).toHaveLength(0);
  });

  it('submit không tin cậy (isTrusted = false) bị bỏ qua', async () => {
    const shop = await pendingFromIframe();
    const page = await openPage(shop, { url: IFRAME_URL, bodyHtml: formHtml });
    page.dispatch(page.doc.querySelector('form'), new page.win.Event('submit', { bubbles: true, cancelable: true }));
    expect(assisted(page)).toHaveLength(0);
  });

  it('form_submit rồi cart:added khớp → vẫn chỉ 1 assisted (form_submit ghi trước)', async () => {
    const shop = await pendingFromIframe();
    const page = await openPage(shop, { url: IFRAME_URL, bodyHtml: formHtml });
    submit(page);
    cartAdded(page, { variantId: IFRAME_VARIANT, quantity: 2 });
    expect(assisted(page)).toHaveLength(1);
    expect(assisted(page)[0]?.method).toBe('form_submit');
  });

  it('cart_event rồi submit → vẫn chỉ 1 assisted (cart_event ghi trước)', async () => {
    const shop = await pendingFromIframe();
    const page = await openPage(shop, { url: IFRAME_URL, bodyHtml: formHtml });
    cartAdded(page, { variantId: IFRAME_VARIANT, quantity: 2 });
    submit(page);
    expect(assisted(page)).toHaveLength(1);
    expect(assisted(page)[0]?.method).toBe('cart_event');
  });
});

describe('hai lớp / hai tab không đếm đôi', () => {
  it('cart_event ở một tab và cart_diff ở tab khác cùng lượt bấm → cùng event_id', async () => {
    const { shop, clickId } = await clickedInTheme();
    const tabA = await openPage(shop);
    const tabB = await openPage(shop);
    cartAdded(tabA, { variantId: VARIANT_A, quantity: 1 });
    tabB.cart.items = [line(PRODUCT, VARIANT_A, 1)];
    await trigger(tabB);
    const a = assisted(tabA)[0];
    const b = assisted(tabB)[0];
    expect(a?.method).toBe('cart_event');
    expect(b?.method).toBe('cart_diff');
    expect(a?.event_id).toBe(`${clickId}:a`);
    expect(b?.event_id).toBe(a?.event_id);
  });
});

describe('/cart.js: chỉ đọc khi có mục chờ, tối đa 1 lần / 2 giây, lỗi nuốt lặng', () => {
  it('trang không có block, không có mục chờ → 0 request /cart.js, 0 beacon', async () => {
    const page = track(createHarness({ url: PRODUCT_URL, bodyHtml: '<form action="/cart/add"><input name="id" value="1001001"></form>' }));
    await page.settle();
    page.dispatch(page.doc, new page.win.Event('visibilitychange'));
    cartAdded(page, { variantId: VARIANT_A, quantity: 1 });
    page.dispatch(page.doc.querySelector('form'), page.trusted(new page.win.Event('submit', { bubbles: true, cancelable: true })));
    page.advance(CART_GAP_MS * 3);
    page.dispatch(page.doc, new page.win.Event('visibilitychange'));
    await page.settle();
    expect(page.cartReads()).toBe(0);
    expect(page.beaconCalls).toHaveLength(0);
  });

  it('nhiều tín hiệu liên tiếp → không quá 1 request / 2 giây', async () => {
    const { shop } = await clickedInTheme();
    const page = await openPage(shop);
    expect(page.cartReads()).toBe(1);
    for (let i = 0; i < 5; i += 1) {
      page.dispatch(page.doc, new page.win.Event('visibilitychange'));
      cartAdded(page, { variantId: '9999999' });
    }
    await page.settle();
    expect(page.cartReads()).toBe(1);
    await trigger(page);
    expect(page.cartReads()).toBe(2);
  });

  it('chỉ GET /cart.js: không gọi /cart/add.js, /cart/change.js, /cart/update.js; fetch và XHR là bản gốc', async () => {
    const { shop } = await clickedInTheme();
    const page = await openPage(shop);
    const fetchBefore = page.win.fetch;
    const xhrOpen = page.win.XMLHttpRequest.prototype.open;
    const xhrSend = page.win.XMLHttpRequest.prototype.send;
    page.cart.items = [line(PRODUCT, VARIANT_A, 1)];
    await trigger(page);
    const urls = page.fetchCalls.map((call) => call.url);
    expect(urls.filter((url) => /\/cart\/(add|change|update)/.test(url))).toEqual([]);
    for (const call of page.fetchCalls.filter((entry) => entry.url.includes('/cart.js'))) {
      expect(call.init?.method ?? 'GET').toBe('GET');
    }
    expect(page.win.fetch).toBe(fetchBefore);
    expect(page.win.XMLHttpRequest.prototype.open).toBe(xhrOpen);
    expect(page.win.XMLHttpRequest.prototype.send).toBe(xhrSend);
  });

  it('lỗi mạng hoặc JSON hỏng → không lỗi, giữ mục chờ, lần sau vẫn thử lại được', async () => {
    const { shop } = await clickedInTheme();
    const page = await openPage(shop);
    page.cart.mode = 'network';
    await trigger(page);
    page.cart.mode = 'bad_json';
    await trigger(page);
    expect(assisted(page)).toHaveLength(0);
    expect(pending(page)).toHaveLength(1);
    page.cart.mode = 'ok';
    page.cart.items = [line(PRODUCT, VARIANT_A, 1)];
    await trigger(page);
    expect(assisted(page)).toHaveLength(1);
  });

  it('webdriver = true → không đọc /cart.js dù có mục chờ', async () => {
    const { shop } = await clickedInTheme();
    const robot = await openPage(shop, { webdriver: true });
    await trigger(robot);
    expect(robot.cartReads()).toBe(0);
  });

  it('href và URL trang không đổi sau toàn bộ luồng', async () => {
    const { shop } = await clickedInTheme();
    const hrefs = [...shop.doc.querySelectorAll('.emb-theme-block a')].map((a) => a.getAttribute('href'));
    const page = await openPage(shop);
    page.cart.items = [line(PRODUCT, VARIANT_A, 1)];
    await trigger(page);
    expect([...shop.doc.querySelectorAll('.emb-theme-block a')].map((a) => a.getAttribute('href'))).toEqual(hrefs);
    expect(page.win.location.href).toBe(PRODUCT_URL);
  });
});
