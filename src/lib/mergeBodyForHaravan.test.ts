import { describe, expect, it } from 'vitest';
import {
  hasHaravanWidgetMarkupInHtml,
  stripAllHaravanWidgetSections,
  stripInlineStaticWgBlocks,
} from './mergeBodyForHaravan.js';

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
