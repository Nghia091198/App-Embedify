import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHarness, type FakeFrame, type Harness, ORG_ID, THEME_DECLARATION } from './snippetHarness';

let harness: Harness | null = null;

afterEach(async () => {
  await harness?.close();
  harness = null;
});

const VARIANT_ID = '777000111';
const PRODUCT = {
  id: '5005',
  title: 'Áo thun',
  handle: 'ao-thun',
  variants: [{ id: VARIANT_ID, available: true, option1: 'M' }],
  options: [{ name: 'Size' }],
  images: [],
  featured_image: '',
};

function setThemeCart(h: Harness, cart: Record<string, unknown>): void {
  (h.win as unknown as { FOX: unknown }).FOX = { cartAction: cart };
}

function enable(h: Harness): FakeFrame {
  const frame = h.addFrame('1');
  h.postFromFrame(frame, { type: 'wg-config', trackingEnabled: true });
  return frame;
}

function addToCart(h: Harness, frame: FakeFrame, extra: Record<string, unknown> = {}): void {
  h.postFromFrame(frame, {
    type: 'wg-add-to-cart',
    reqId: 1,
    variantId: VARIANT_ID,
    quantity: 2,
    title: 'Áo thun',
    productId: '5005',
    ...extra,
  });
}

describe('snippet: atc_direct từ iframe (handleCartAdd)', () => {
  it('nhánh fetch /cart/add.js thành công → 1 atc_direct, luồng thêm giỏ vẫn chạy như cũ', async () => {
    harness = createHarness();
    const frame = enable(harness);
    addToCart(harness, frame);
    await harness.settle();
    harness.flush();
    expect(harness.fetchCalls.some((call) => call.url.includes('/cart/add.js'))).toBe(true);
    expect(frame.source.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'wg-add-to-cart-success', reqId: 1 }),
      '*',
    );
    expect(harness.events()).toHaveLength(1);
    expect(harness.events()[0]).toMatchObject({
      type: 'atc_direct',
      product_id: '5005',
      variant_id: VARIANT_ID,
      quantity: 2,
      org_id: ORG_ID,
      block_index: 1,
      render_mode: 'iframe',
      source: 'block',
      method: 'direct',
    });
  });

  it('nhánh fetch thất bại (Haravan từ chối) → không ghi', async () => {
    harness = createHarness({ cartAddOk: false });
    const frame = enable(harness);
    addToCart(harness, frame);
    await harness.settle();
    harness.flush();
    expect(frame.source.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'wg-add-to-cart-error' }),
      '*',
    );
    expect(harness.events()).toHaveLength(0);
  });

  it('nhánh cartApi của theme thành công → 1 atc_direct và không gọi /cart/add.js', async () => {
    harness = createHarness({ themeDeclaration: { ...THEME_DECLARATION, cartApi: 'FOX.cartAction' } });
    const addToCartApi = vi.fn().mockResolvedValue({});
    setThemeCart(harness, { addToCart: addToCartApi });
    const frame = enable(harness);
    addToCart(harness, frame);
    await harness.settle();
    harness.flush();
    expect(addToCartApi).toHaveBeenCalledWith({ variantId: VARIANT_ID, quantity: 2 });
    expect(harness.fetchCalls.some((call) => call.url.includes('/cart/add.js'))).toBe(false);
    expect(harness.events()).toHaveLength(1);
    expect(harness.events()[0]).toMatchObject({ type: 'atc_direct', product_id: '5005', variant_id: VARIANT_ID, quantity: 2 });
  });

  it('nhánh cartApi của theme báo lỗi → không ghi', async () => {
    harness = createHarness({ themeDeclaration: { ...THEME_DECLARATION, cartApi: 'FOX.cartAction' } });
    setThemeCart(harness, { addToCart: vi.fn().mockRejectedValue(new Error('hết hàng')) });
    const frame = enable(harness);
    addToCart(harness, frame);
    await harness.settle();
    harness.flush();
    expect(harness.events()).toHaveLength(0);
  });

  it('frame cũ không gửi productId → vẫn thêm giỏ bình thường, không ghi', async () => {
    harness = createHarness();
    const frame = enable(harness);
    addToCart(harness, frame, { productId: undefined });
    await harness.settle();
    harness.flush();
    expect(frame.source.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'wg-add-to-cart-success' }),
      '*',
    );
    expect(harness.events()).toHaveLength(0);
  });

  it('tin thêm giỏ từ cửa sổ không phải iframe của block → thêm giỏ như cũ, không ghi', async () => {
    harness = createHarness();
    enable(harness);
    harness.postFromStranger({ type: 'wg-add-to-cart', reqId: 1, variantId: VARIANT_ID, quantity: 1, productId: '5005' });
    await harness.settle();
    harness.flush();
    expect(harness.events()).toHaveLength(0);
  });
});

describe('snippet: atc_direct trong xem nhanh (wgQvAddToCart)', () => {
  function openQuickview(h: Harness, frame: FakeFrame): void {
    h.postFromFrame(frame, { type: 'wg-open-quickview', product: PRODUCT, enableAddToCart: true });
  }

  function press(h: Harness, id: string): void {
    const button = h.doc.getElementById(id) as HTMLButtonElement;
    const handler = button.onclick as ((this: HTMLElement, event: Event) => unknown) | null;
    handler?.call(button, new h.win.Event('click') as unknown as Event);
  }

  it('thêm giỏ thành công (nhánh fetch) → atc_direct nguồn quickview', async () => {
    harness = createHarness();
    const frame = enable(harness);
    openQuickview(harness, frame);
    press(harness, 'wg-pqv-add');
    await harness.settle();
    harness.flush();
    expect(harness.events()).toHaveLength(1);
    expect(harness.events()[0]).toMatchObject({
      type: 'atc_direct',
      product_id: '5005',
      variant_id: VARIANT_ID,
      quantity: 1,
      source: 'quickview',
      render_mode: 'iframe',
      block_index: 1,
    });
  });

  it('mua ngay thành công → ghi và gửi beacon ngay, trước khi chuyển sang /checkout', async () => {
    harness = createHarness();
    const frame = enable(harness);
    openQuickview(harness, frame);
    press(harness, 'wg-pqv-buy');
    await harness.settle();
    expect(harness.events()).toHaveLength(1);
    expect(harness.events()[0]).toMatchObject({ type: 'atc_direct', source: 'quickview', product_id: '5005' });
    expect(harness.win.location.href).toContain('/checkout');
  });

  it('thêm giỏ thất bại → không ghi', async () => {
    harness = createHarness({ cartAddOk: false });
    const frame = enable(harness);
    openQuickview(harness, frame);
    press(harness, 'wg-pqv-add');
    await harness.settle();
    harness.flush();
    expect(harness.events()).toHaveLength(0);
  });

  it('nhánh cartApi của theme: thêm giỏ và mua ngay thành công → ghi; lỗi → không ghi', async () => {
    harness = createHarness({ themeDeclaration: { ...THEME_DECLARATION, cartApi: 'FOX.cartAction' } });
    const buyNow = vi.fn().mockResolvedValue({});
    const addToCartApi = vi.fn().mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('lỗi'));
    setThemeCart(harness, { addToCart: addToCartApi, buyNow });
    const frame = enable(harness);

    openQuickview(harness, frame);
    press(harness, 'wg-pqv-add');
    await harness.settle();
    expect(addToCartApi).toHaveBeenCalledTimes(1);

    openQuickview(harness, frame);
    press(harness, 'wg-pqv-add');
    await harness.settle();
    expect(addToCartApi).toHaveBeenCalledTimes(2);

    openQuickview(harness, frame);
    press(harness, 'wg-pqv-buy');
    await harness.settle();
    expect(buyNow).toHaveBeenCalledTimes(1);

    harness.flush();
    const events = harness.events();
    expect(events).toHaveLength(2);
    expect(events.every((event) => event.type === 'atc_direct' && event.source === 'quickview')).toBe(true);
  });
});
