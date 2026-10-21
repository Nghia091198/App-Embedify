import { describe, expect, it } from 'vitest';
import {
  collapseDuplicateMerchantTailAfterWidgets,
  collapseExactDuplicatePlainHtml,
} from '@/shared/lib/descriptionContentDedupe.js';
import {
  hasHaravanWidgetMarkupInHtml,
  stripAllHaravanWidgetSections,
  stripInlineStaticWgBlocks,
} from '@/shared/lib/mergeBodyForHaravan.js';

describe('hasHaravanWidgetMarkupInHtml', () => {
  it('nhận diện placeholder iframe', () => {
    expect(hasHaravanWidgetMarkupInHtml('<!--wg:iframe-widget:0--><img class="wg-block-placeholder"/>')).toBe(
      true,
    );
  });

  it('false khi chỉ có mô tả merchant', () => {
    expect(hasHaravanWidgetMarkupInHtml('<p>Chỉ mô tả</p>')).toBe(false);
  });
});

describe('collapseDuplicateMerchantTailAfterWidgets', () => {
  it('gỡ mô tả lặp lại sau widget (desc + widget + desc đầu)', () => {
    const desc =
      '<p>Tên sản phẩm: ABC</p><p>Chất liệu: cotton</p><p>Sản xuất: Việt Nam</p>';
    const widget =
      '<!--wg:iframe-widget:0--><img class="wg-block-placeholder"/><!--/wg:iframe-widget:0-->';
    const dup = `${desc}${widget}${desc}`;
    const out = collapseDuplicateMerchantTailAfterWidgets(dup);
    expect(out).toContain('Tên sản phẩm: ABC');
    expect(out).toContain('wg:iframe-widget:0');
    expect(out.match(/Tên sản phẩm: ABC/g)?.length).toBe(1);
  });

  it('giữ đoạn tiếp theo hợp lệ sau widget (không trùng đầu)', () => {
    const before = '<p>Đoạn 1</p><p>Đoạn 2 kết thúc Sản xuất VN</p>';
    const after = '<p>Đoạn 3 tiếp theo không lặp</p>';
    const widget =
      '<!--wg:iframe-widget:0--><img class="wg-block-placeholder"/><!--/wg:iframe-widget:0-->';
    const html = `${before}${widget}${after}`;
    const out = collapseDuplicateMerchantTailAfterWidgets(html);
    expect(out).toContain('Đoạn 3 tiếp theo');
  });
});

describe('collapseExactDuplicatePlainHtml', () => {
  it('cắt plain text ghép đôi', () => {
    const block = 'Tên SP: X. Chất liệu cotton. Sản xuất VN.';
    const html = `<p>${block}</p><p>${block}</p>`;
    const out = collapseExactDuplicatePlainHtml(html);
    expect(out).toBe(`<p>${block}</p>`);
  });
});

describe('stripInlineStaticWgBlocks', () => {
  it('gỡ .wg-block tĩnh khi body có iframe placeholder', () => {
    const staticGrid =
      '<div class="wg-block wg-block--grid"><div class="wg-block-title">X</div><div class="wg-grid">old</div></div>';
    const html = ['<!--wg:iframe-widget:0-->', staticGrid, '<!--/wg:iframe-widget:0-->'].join('\n');
    const out = stripInlineStaticWgBlocks(html);
    expect(out).not.toContain('wg-block--grid');
    expect(out).toContain('wg:iframe-widget:0');
  });

  it('không đụng khi không có iframe marker (mặc định)', () => {
    const html = '<div class="wg-block wg-block--grid"><div class="wg-grid">ok</div></div>';
    expect(stripInlineStaticWgBlocks(html)).toBe(html);
  });

  it('force gỡ tĩnh khi merge iframe dù không còn marker', () => {
    const html = '<div class="wg-block wg-block--grid"><div class="wg-grid">old</div></div><p>mô tả</p>';
    const out = stripInlineStaticWgBlocks(html, true);
    expect(out).not.toContain('wg-block--grid');
    expect(out).toContain('mô tả');
  });

  it('stripAll gỡ cả marker tĩnh và iframe', () => {
    const html = [
      '<!--wg:widget-blocks--><div class="wg-block wg-block--grid"></div><!--/wg:widget-blocks-->',
      '<!--wg:iframe-widget:0--><img class="wg-block-placeholder"/><!--/wg:iframe-widget:0-->',
    ].join('');
    const out = stripAllHaravanWidgetSections(html);
    expect(out).not.toContain('wg-block');
    expect(out).not.toContain('wg:iframe');
  });
});
