import { afterEach, describe, expect, it } from 'vitest';
import { type Harness, mountThemeBlock } from './snippetHarness';

let harness: Harness | null = null;

afterEach(async () => {
  await harness?.close();
  harness = null;
});

const VARIANT_A = '9001000001';
const VARIANT_B = '9002000002';

function cardWithButton(productId: string, variantId: string | null): string {
  const variantAttr = variantId ? ` data-variant-id="${variantId}"` : '';
  return `<div data-emb-product-id="${productId}"><a class="card-link" href="/products/p-${productId}">Xem</a><button type="button" class="card-add"${variantAttr}>Thêm</button></div>`;
}

function pressAdd(h: Harness, productId = '1001'): void {
  const button = h.doc.querySelector(`[data-emb-product-id="${productId}"] button`);
  if (!button) throw new Error('Không thấy nút trong thẻ theme');
  h.click(button);
}

function cartAdded(h: Harness, detail: object | undefined, target: 'document' | 'window' = 'document'): void {
  const event = new h.win.CustomEvent('cart:added', { detail, bubbles: target === 'document' });
  if (target === 'window') h.dispatch(h.win, event);
  else h.dispatch(h.doc, event);
}

describe('snippet: ý định thêm giỏ trên thẻ theme + cart:added', () => {
  it('có variant: bấm nút rồi cart:added {variantId} → 1 atc_direct kèm variant_id', async () => {
    harness = await mountThemeBlock({ cardHtml: (id) => cardWithButton(id, VARIANT_A) });
    pressAdd(harness);
    cartAdded(harness, { variantId: VARIANT_A, quantity: 3 });
    harness.flush();
    expect(harness.events()).toHaveLength(1);
    expect(harness.events()[0]).toMatchObject({
      type: 'atc_direct',
      product_id: '1001',
      variant_id: VARIANT_A,
      quantity: 3,
      render_mode: 'theme',
      theme_family: 'FOX',
      source: 'block',
      method: 'direct',
    });
  });

  it('có variant: cart:added dạng {items: [...]} (id hoặc variant_id) → 1 atc_direct', async () => {
    harness = await mountThemeBlock({ cardHtml: (id) => cardWithButton(id, VARIANT_A) });
    pressAdd(harness);
    cartAdded(harness, { items: [{ variant_id: VARIANT_B, quantity: 1 }, { id: VARIANT_A, quantity: 2 }] });
    harness.flush();
    expect(harness.events()).toHaveLength(1);
    expect(harness.events()[0]).toMatchObject({ variant_id: VARIANT_A, quantity: 2 });
  });

  it('cart:added bắn trên window cũng được nhận', async () => {
    harness = await mountThemeBlock({ cardHtml: (id) => cardWithButton(id, VARIANT_A) });
    pressAdd(harness);
    cartAdded(harness, { variantId: VARIANT_A }, 'window');
    harness.flush();
    expect(harness.events()).toHaveLength(1);
  });

  it('có variant: xem nhanh của theme mở lâu hơn 10 giây (45 giây) vẫn ghi', async () => {
    harness = await mountThemeBlock({ cardHtml: (id) => cardWithButton(id, VARIANT_A) });
    pressAdd(harness);
    harness.advance(45_000);
    cartAdded(harness, { variantId: VARIANT_A });
    harness.flush();
    expect(harness.events()).toHaveLength(1);
    expect(harness.events()[0]).toMatchObject({ type: 'atc_direct', variant_id: VARIANT_A });
  });

  it('có variant: quá 60 giây → không ghi', async () => {
    harness = await mountThemeBlock({ cardHtml: (id) => cardWithButton(id, VARIANT_A) });
    pressAdd(harness);
    harness.advance(60_001);
    cartAdded(harness, { variantId: VARIANT_A });
    harness.flush();
    expect(harness.events()).toHaveLength(0);
  });

  it('có variant: cart:added của variant khác hoặc không kèm variant → không ghi', async () => {
    harness = await mountThemeBlock({ cardHtml: (id) => cardWithButton(id, VARIANT_A) });
    pressAdd(harness);
    cartAdded(harness, { variantId: VARIANT_B });
    cartAdded(harness, {});
    cartAdded(harness, undefined);
    harness.flush();
    expect(harness.events()).toHaveLength(0);
    cartAdded(harness, { variantId: VARIANT_A });
    harness.flush();
    expect(harness.events()).toHaveLength(1);
  });

  it('không có variant: cart:added trong 10 giây → ghi (không có variant_id)', async () => {
    harness = await mountThemeBlock({ cardHtml: (id) => cardWithButton(id, null) });
    pressAdd(harness);
    harness.advance(9_000);
    cartAdded(harness, {});
    harness.flush();
    expect(harness.events()).toHaveLength(1);
    expect(harness.events()[0]).toMatchObject({ type: 'atc_direct', product_id: '1001' });
    expect(harness.events()[0]?.variant_id).toBeUndefined();
  });

  it('không có variant: quá 10 giây (11 giây, 45 giây) → không ghi', async () => {
    harness = await mountThemeBlock({ cardHtml: (id) => cardWithButton(id, null) });
    pressAdd(harness);
    harness.advance(10_001);
    cartAdded(harness, {});
    harness.flush();
    expect(harness.events()).toHaveLength(0);

    pressAdd(harness);
    harness.advance(45_000);
    cartAdded(harness, {});
    harness.flush();
    expect(harness.events()).toHaveLength(0);
  });

  it('không có variant nhưng cart:added kèm variant → ghi và lấy variant_id từ cart:added', async () => {
    harness = await mountThemeBlock({ cardHtml: (id) => cardWithButton(id, null) });
    pressAdd(harness);
    cartAdded(harness, { variantId: VARIANT_B });
    harness.flush();
    expect(harness.events()[0]).toMatchObject({ variant_id: VARIANT_B });
  });

  it('cart:added không có ý định trước → không ghi', async () => {
    harness = await mountThemeBlock({ cardHtml: (id) => cardWithButton(id, VARIANT_A) });
    cartAdded(harness, { variantId: VARIANT_A });
    harness.flush();
    expect(harness.events()).toHaveLength(0);
  });

  it('một ý định chỉ xác nhận một lần', async () => {
    harness = await mountThemeBlock({ cardHtml: (id) => cardWithButton(id, VARIANT_A) });
    pressAdd(harness);
    cartAdded(harness, { variantId: VARIANT_A });
    cartAdded(harness, { variantId: VARIANT_A });
    harness.flush();
    expect(harness.events()).toHaveLength(1);
  });

  it('bấm link sản phẩm không tạo ý định; bấm nút bằng sự kiện không tin cậy không tạo ý định', async () => {
    harness = await mountThemeBlock({ cardHtml: (id) => cardWithButton(id, VARIANT_A) });
    const link = harness.doc.querySelector('.card-link') as HTMLElement;
    harness.click(link);
    const button = harness.doc.querySelector('.card-add') as HTMLElement;
    harness.dispatch(button, new harness.win.MouseEvent('click', { bubbles: true }));
    cartAdded(harness, { variantId: VARIANT_A });
    harness.flush();
    const types = harness.events().map((event) => event.type);
    expect(types).not.toContain('atc_direct');
    expect(types).toEqual(['product_click', 'atc_assisted']);
  });

  it('hai thẻ: cart:added khớp variant của thẻ bấm trước vẫn ghi đúng sản phẩm đó', async () => {
    harness = await mountThemeBlock({
      productIds: ['1001', '1002'],
      cardHtml: (id) => cardWithButton(id, id === '1001' ? VARIANT_A : VARIANT_B),
    });
    pressAdd(harness, '1001');
    pressAdd(harness, '1002');
    cartAdded(harness, { variantId: VARIANT_A });
    harness.flush();
    expect(harness.events()).toHaveLength(1);
    expect(harness.events()[0]).toMatchObject({ product_id: '1001', variant_id: VARIANT_A });
  });
});

describe('snippet: nhận biết variant trong ô sản phẩm của theme', () => {
  const cases: Array<[string, (id: string) => string]> = [
    ['[data-variant-id]', (id) => `<div data-emb-product-id="${id}"><button type="button" data-variant-id="${VARIANT_A}">Thêm</button></div>`],
    [
      'input[name="id"]',
      (id) => `<form data-emb-product-id="${id}"><input type="hidden" name="id" value="${VARIANT_A}"><button type="button">Thêm</button></form>`,
    ],
    [
      'select[name="id"] option[value]',
      (id) =>
        `<div data-emb-product-id="${id}"><select name="id"><option value="${VARIANT_A}">M</option><option value="${VARIANT_B}">L</option></select><button type="button">Thêm</button></div>`,
    ],
    [
      'thuộc tính của <add-to-cart>',
      (id) => `<div data-emb-product-id="${id}"><add-to-cart variant-id="${VARIANT_A}"><button type="button">Thêm</button></add-to-cart></div>`,
    ],
  ];

  it.each(cases)('%s', async (_name, cardHtml) => {
    harness = await mountThemeBlock({ cardHtml });
    pressAdd(harness);
    harness.advance(30_000);
    cartAdded(harness, { variantId: VARIANT_A });
    harness.flush();
    expect(harness.events()).toHaveLength(1);
    expect(harness.events()[0]).toMatchObject({ product_id: '1001', variant_id: VARIANT_A });
  });

  it('data-variant-ids="111111,222222" trên <product-card>: variant trong danh sách → ghi; ngoài danh sách → không', async () => {
    const productCard = (id: string) =>
      `<product-card data-emb-product-id="${id}" data-variant-ids="111111,222222"><a class="card-link" href="/products/p-${id}">Xem</a><button type="button">Thêm</button></product-card>`;
    harness = await mountThemeBlock({ cardHtml: productCard });
    pressAdd(harness);
    harness.advance(30_000);
    cartAdded(harness, { variantId: '333333' });
    harness.flush();
    expect(harness.events()).toHaveLength(0);
    cartAdded(harness, { variantId: '222222' });
    harness.flush();
    expect(harness.events()).toHaveLength(1);
    expect(harness.events()[0]).toMatchObject({ type: 'atc_direct', product_id: '1001', variant_id: '222222' });
  });

  it('data-variant-ids trên phần tử con, có khoảng trắng, giá trị rác và trùng → chỉ lấy giá trị hợp lệ, không trùng', async () => {
    harness = await mountThemeBlock({
      cardHtml: (id) =>
        `<div data-emb-product-id="${id}"><span data-variant-ids=" 111111 , abc,,222222,111111 "></span><button type="button">Thêm</button></div>`,
    });
    pressAdd(harness);
    cartAdded(harness, { variantId: 'abc' });
    cartAdded(harness, {});
    harness.flush();
    expect(harness.events()).toHaveLength(0);
    cartAdded(harness, { variantId: '111111' });
    harness.flush();
    expect(harness.events()).toHaveLength(1);
    expect(harness.events()[0]).toMatchObject({ variant_id: '111111' });
  });

  it('cart:added có detail { variantId, quantity, buyNow: true } → vẫn ghi atc_direct', async () => {
    harness = await mountThemeBlock({ cardHtml: (id) => cardWithButton(id, VARIANT_A) });
    pressAdd(harness);
    cartAdded(harness, { variantId: VARIANT_A, quantity: 2, buyNow: true });
    harness.flush();
    expect(harness.events()).toHaveLength(1);
    expect(harness.events()[0]).toMatchObject({ type: 'atc_direct', product_id: '1001', variant_id: VARIANT_A, quantity: 2 });
  });

  it('chỉ lấy option của select liên quan variant, bỏ qua select số lượng', async () => {
    harness = await mountThemeBlock({
      cardHtml: (id) =>
        `<div data-emb-product-id="${id}"><select name="quantity"><option value="1000001">1</option></select><button type="button">Thêm</button></div>`,
    });
    pressAdd(harness);
    harness.advance(30_000);
    cartAdded(harness, {});
    harness.flush();
    expect(harness.events()).toHaveLength(0);
  });
});
