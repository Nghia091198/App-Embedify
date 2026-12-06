import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Window } from 'happy-dom';
import { afterEach, describe, expect, it } from 'vitest';

const FRAME_SOURCE = readFileSync(resolve(__dirname, '../../public/widget-frame.html'), 'utf8');
const FUNCTION_START = FRAME_SOURCE.indexOf('function wgCardVariantIds(card) {');
const FUNCTION_END = FRAME_SOURCE.indexOf('\n        }\n', FUNCTION_START) + '\n        }\n'.length;
const FUNCTION_SOURCE = FRAME_SOURCE.slice(FUNCTION_START, FUNCTION_END);

let win: Window | null = null;

afterEach(async () => {
  await win?.happyDOM.close();
  win = null;
});

function variantIdsOf(cardHtml: string): string[] {
  win = new Window();
  win.document.body.innerHTML = cardHtml;
  win.eval(`${FUNCTION_SOURCE}; window.__variantIdsOf = wgCardVariantIds;`);
  const card = win.document.querySelector('.wg-product-card');
  return (win as unknown as { __variantIdsOf: (el: unknown) => string[] }).__variantIdsOf(card);
}

describe('widget-frame.html: variantIds gửi kèm khi bấm sản phẩm', () => {
  it('tìm thấy hàm lấy variant của thẻ', () => {
    expect(FUNCTION_START).toBeGreaterThan(0);
    expect(FUNCTION_SOURCE).toContain('wgCardVariantIds');
  });

  it('lấy từ data-variant-ids của thẻ', () => {
    expect(variantIdsOf('<div class="wg-product-card" data-product-id="1" data-variant-ids="111,112,,113"></div>')).toEqual(['111', '112', '113']);
  });

  it('thẻ cũ không có data-variant-ids: lấy từ dữ liệu xem nhanh của thẻ', () => {
    const html = `<div class="wg-product-card" data-product-id="1"><button data-product-variants='[{"id":"221"},{"id":222},{}]'></button></div>`;
    expect(variantIdsOf(html)).toEqual(['221', '222']);
  });

  it('không có dữ liệu hoặc dữ liệu hỏng → danh sách rỗng, không lỗi', () => {
    expect(variantIdsOf('<div class="wg-product-card"></div>')).toEqual([]);
    expect(variantIdsOf(`<div class="wg-product-card"><button data-product-variants='khong-phai-json'></button></div>`)).toEqual([]);
  });

  it('wg-navigate gửi productId + variantIds; wg-product-click gửi thêm url và variantIds', () => {
    expect(FRAME_SOURCE).toContain("type: 'wg-navigate', url: href, productId: navProductId, variantIds: wgCardVariantIds(navCard)");
    expect(FRAME_SOURCE).toContain("type: 'wg-product-click', productId: productId, url: navLink.getAttribute('href') || '', variantIds: wgCardVariantIds(card)");
  });

  it('vẫn không đổi href và không chặn tab mới: auxclick chỉ nghe', () => {
    const auxclick = FRAME_SOURCE.slice(FRAME_SOURCE.indexOf("document.addEventListener('auxclick'"));
    expect(auxclick).toContain('{ capture: true, passive: true }');
    expect(auxclick.slice(0, auxclick.indexOf('</script>'))).not.toContain('preventDefault');
  });
});
