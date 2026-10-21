import { describe, expect, it } from 'vitest';
import {
  collapseDuplicateMerchantTailAfterWidgets,
  collapseExactDuplicatePlainHtml,
  descriptionPlainTextsAreNearDuplicate,
  normalizeMerchantDescriptionHtml,
  plainFragmentAlreadyInText,
} from '@/shared/lib/descriptionContentDedupe.js';

describe('descriptionContentDedupe', () => {
  it('gỡ mô tả lặp sau widget', () => {
    const desc =
      '<p>Tên sản phẩm: ABC</p><p>Chất liệu: cotton</p><p>Sản xuất: Việt Nam</p>';
    const widget =
      '<!--wg:iframe-widget:0--><img class="wg-block-placeholder"/><!--/wg:iframe-widget:0-->';
    const out = normalizeMerchantDescriptionHtml(`${desc}${widget}${desc}`);
    expect(out.match(/Tên sản phẩm: ABC/g)?.length).toBe(1);
  });

  it('cắt plain ghép đôi', () => {
    const block = 'Tên SP: X. Chất liệu cotton. Sản xuất VN.';
    const html = `<p>${block}</p><p>${block}</p>`;
    expect(collapseExactDuplicatePlainHtml(html)).toBe(`<p>${block}</p>`);
  });

  it('gỡ đoạn cuối lặp (suffix đã có trước widget)', () => {
    const head =
      '<p>Size 29-36</p><p>Hướng dẫn bảo quản và giặt ủi:</p><ul><li>Ủi nhiệt độ thấp</li></ul><p>Lưu ý: Hình ảnh minh họa</p>';
    const tail = '<p>Hướng dẫn bảo quản và giặt ủi:</p><ul><li>Ủi nhiệt độ thấp</li></ul><p>Lưu ý: Hình ảnh minh họa</p>';
    const widget =
      '<!--wg:iframe-widget:0--><img class="wg-block-placeholder"/><!--/wg:iframe-widget:0-->';
    const out = collapseDuplicateMerchantTailAfterWidgets(`${head}${widget}${tail}`);
    expect(out).not.toContain('Lưu ý: Hình ảnh minh họa</p><p>Hướng dẫn');
    expect(out.match(/Hướng dẫn bảo quản/g)?.length).toBe(1);
  });

  it('plainFragmentAlreadyInText', () => {
    const box = 'abc spec hướng dẫn bảo quản lưu ý hình ảnh minh họa';
    expect(plainFragmentAlreadyInText('hướng dẫn bảo quản lưu ý', box)).toBe(true);
    expect(plainFragmentAlreadyInText('nội dung hoàn toàn mới', box)).toBe(false);
  });

  it('descriptionPlainTextsAreNearDuplicate', () => {
    const t = 'Miêu tả: Quần kaki. Size S M L. Màu xanh. Chất liệu kaki.';
    expect(descriptionPlainTextsAreNearDuplicate(t, t)).toBe(true);
    expect(descriptionPlainTextsAreNearDuplicate(t, t + ' thêm')).toBe(true);
    expect(descriptionPlainTextsAreNearDuplicate(t, 'hoàn toàn khác')).toBe(false);
  });
});
