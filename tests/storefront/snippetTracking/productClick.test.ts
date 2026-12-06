import { afterEach, describe, expect, it } from 'vitest';
import {
  APP_ORIGIN,
  CONTENT_ID,
  createHarness,
  type Harness,
  mountThemeBlock,
  ORG_ID,
} from './snippetHarness';

let harness: Harness | null = null;

afterEach(async () => {
  await harness?.close();
  harness = null;
});

function productLink(h: Harness, productId = '1001'): HTMLAnchorElement {
  const link = h.doc.querySelector(`.emb-theme-block [data-emb-product-id="${productId}"] a.card-link`);
  if (!link) throw new Error('Không thấy link sản phẩm trong khối theme');
  return link as HTMLAnchorElement;
}

describe('snippet: product_click trên thẻ theme', () => {
  it('khối theme được dựng bằng chính luồng của snippet', async () => {
    harness = await mountThemeBlock();
    expect(harness.doc.querySelector('.emb-theme-block')).not.toBeNull();
    expect(productLink(harness)).not.toBeNull();
  });

  it('bấm thường → đúng 1 product_click, đúng product_id và dữ liệu block', async () => {
    harness = await mountThemeBlock();
    harness.click(productLink(harness));
    expect(harness.events()).toHaveLength(1);
    expect(harness.events()[0]).toMatchObject({
      type: 'product_click',
      product_id: '1001',
      org_id: ORG_ID,
      content_type: 'article',
      content_id: CONTENT_ID,
      block_index: 0,
      render_mode: 'theme',
      theme_family: 'FOX',
      source: 'block',
      method: 'direct',
    });
    expect(harness.beaconCalls[0]?.url).toBe(`${APP_ORIGIN}/api/t/events`);
  });

  it('Ctrl / ⌘ + bấm → đúng 1 product_click', async () => {
    harness = await mountThemeBlock();
    harness.click(productLink(harness), { ctrlKey: true });
    expect(harness.events()).toHaveLength(1);
    harness.advance(5_000);
    harness.click(productLink(harness), { metaKey: true });
    expect(harness.events()).toHaveLength(2);
  });

  it('bấm chuột giữa (auxclick nút 1) → 1 product_click; nút phải không tính', async () => {
    harness = await mountThemeBlock();
    harness.auxclick(productLink(harness), 2);
    expect(harness.events()).toHaveLength(0);
    harness.auxclick(productLink(harness), 1);
    expect(harness.events()).toHaveLength(1);
    expect(harness.events()[0]).toMatchObject({ type: 'product_click', product_id: '1001' });
  });

  it('bấm lặp cùng sản phẩm trong 1 giây = 1 lần, sau 1 giây tính lần mới', async () => {
    harness = await mountThemeBlock();
    harness.click(productLink(harness));
    harness.advance(400);
    harness.click(productLink(harness));
    expect(harness.events()).toHaveLength(1);
    harness.advance(1_000);
    harness.click(productLink(harness));
    expect(harness.events()).toHaveLength(2);
  });

  it('sự kiện không do người dùng thật (isTrusted = false) bị bỏ qua', async () => {
    harness = await mountThemeBlock();
    harness.dispatch(productLink(harness), new harness.win.MouseEvent('click', { bubbles: true }));
    expect(harness.events()).toHaveLength(0);
  });

  it('link không phải trang sản phẩm không tính', async () => {
    harness = await mountThemeBlock({
      cardHtml: (id) => `<div data-emb-product-id="${id}"><a class="card-link" href="/collections/all">x</a></div>`,
    });
    harness.click(productLink(harness));
    expect(harness.events()).toHaveLength(0);
  });
});

describe('snippet: product_click từ iframe của block', () => {
  it('tin wg-navigate từ iframe → 1 product_click kèm dữ liệu block của iframe', async () => {
    harness = createHarness();
    const frame = harness.addFrame('2');
    harness.postFromFrame(frame, { type: 'wg-config', trackingEnabled: true });
    harness.postFromFrame(frame, { type: 'wg-navigate', url: '/products/ao-thun', productId: '5005' });
    expect(harness.events()).toHaveLength(1);
    expect(harness.events()[0]).toMatchObject({
      type: 'product_click',
      product_id: '5005',
      org_id: ORG_ID,
      content_type: 'article',
      content_id: CONTENT_ID,
      block_index: 2,
      render_mode: 'iframe',
    });
  });

  it('tin wg-product-click (chuột giữa) → 1 product_click', async () => {
    harness = createHarness();
    const frame = harness.addFrame();
    harness.postFromFrame(frame, { type: 'wg-config', trackingEnabled: true });
    harness.postFromFrame(frame, { type: 'wg-product-click', productId: '5005' });
    expect(harness.events()).toHaveLength(1);
    expect(harness.events()[0]).toMatchObject({ type: 'product_click', product_id: '5005' });
  });

  it('wg-product-click rồi wg-navigate của cùng một lần bấm → vẫn 1 lần', async () => {
    harness = createHarness();
    const frame = harness.addFrame();
    harness.postFromFrame(frame, { type: 'wg-config', trackingEnabled: true });
    harness.postFromFrame(frame, { type: 'wg-product-click', productId: '5005' });
    harness.postFromFrame(frame, { type: 'wg-navigate', url: '/products/ao-thun', productId: '5005' });
    expect(harness.events()).toHaveLength(1);
  });

  it('tin từ cửa sổ không phải iframe của block → bỏ qua', async () => {
    harness = createHarness();
    const frame = harness.addFrame();
    harness.postFromFrame(frame, { type: 'wg-config', trackingEnabled: true });
    harness.postFromStranger({ type: 'wg-navigate', url: '/products/x', productId: '5005' });
    harness.postFromStranger({ type: 'wg-product-click', productId: '5005' });
    expect(harness.events()).toHaveLength(0);
  });

  it('wg-navigate vẫn chuyển trang như cũ; thiếu productId thì không ghi, không lỗi', async () => {
    harness = createHarness();
    const frame = harness.addFrame();
    harness.postFromFrame(frame, { type: 'wg-config', trackingEnabled: true });
    harness.postFromFrame(frame, { type: 'wg-navigate', url: 'https://shop.test/products/ao-thun' });
    expect(harness.events()).toHaveLength(0);
    expect(harness.win.location.href).toBe('https://shop.test/products/ao-thun');
  });
});
