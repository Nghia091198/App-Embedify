import { describe, expect, it } from 'vitest';
import { buildHaravanWidgetPlaceholderMarkup } from '@/shared/lib/haravanWidgetPlaceholder.js';
import {
  approximateHaravanDescriptionIsBlank,
  approximateLiquidStripHtml,
  buildHaravanProductBodyPlain,
  resolveHaravanProductBodyPlainForPut,
  ensureHaravanDescriptionPassesStripHtml,
  stripDescCheckMarkup,
  WG_DESC_CHECK_MARKUP,
} from '@/shared/lib/haravanProductDescription.js';
import { mergeHaravanBodyWithStaticBlocksAndWidgetFrame, stripAllHaravanWidgetSections } from '@/shared/lib/mergeBodyForHaravan.js';
import type { WidgetBlockRow } from '@/shared/types/widget.js';

const sampleBlock = {
  id: 'b1',
  org_id: 'o1',
  content_type: 'product' as const,
  content_id: 'p1',
  block_index: 0,
  title: null,
  position: 'end',
  display_type: 'grid' as const,
  grid_desktop_cols: 4 as const,
  grid_mobile_cols: 2 as const,
  grid_gap_px: 12,
  slider_desktop_count: 4,
  slider_mobile_count: 1,
  product_ids: [],
  products_cache: [],
  created_at: '',
  updated_at: '',
};

describe('approximateLiquidStripHtml + widget-only product', () => {
  it('placeholder thuần widget → strip_html rỗng (vấn đề theme)', () => {
    const ph = buildHaravanWidgetPlaceholderMarkup(
      'https://app.example.com',
      'o1',
      'product',
      '99',
      0,
      null,
      undefined,
    );
    expect(approximateLiquidStripHtml(ph).length).toBe(0);
  });

  it('placeholder thuần widget → blank theo theme (trước anchor)', () => {
    const ph = buildHaravanWidgetPlaceholderMarkup(
      'https://app.example.com',
      'o1',
      'product',
      '99',
      0,
      null,
      undefined,
    );
    expect(approximateHaravanDescriptionIsBlank(ph)).toBe(true);
  });

  it('ensureHaravanDescriptionPassesStripHtml → size > 0, không thêm hr hay ngoặc', () => {
    const ph = buildHaravanWidgetPlaceholderMarkup(
      'https://app.example.com',
      'o1',
      'product',
      '99',
      0,
      null,
      undefined,
    );
    const out = ensureHaravanDescriptionPassesStripHtml(ph, true);
    expect(out).toContain(WG_DESC_CHECK_MARKUP);
    expect(out).not.toContain('<hr');
    expect(out).not.toMatch(/\{|\}/);
    expect(approximateLiquidStripHtml(out).length).toBeGreaterThan(0);
    expect(approximateHaravanDescriptionIsBlank(out)).toBe(false);
    expect(buildHaravanProductBodyPlain(out)).toBe('.');
  });

  it('có mô tả merchant → không chèn anchor thừa', () => {
    const body = '<p>Mô tả sản phẩm thật</p>';
    const merged = mergeHaravanBodyWithStaticBlocksAndWidgetFrame(body, [sampleBlock as WidgetBlockRow], {
      flags: { enable_add_to_cart: true, enable_quick_view: false, show_price: true, show_variants: false, show_quantity: false, show_product_thumbs: true, product_thumb_count: 4, enable_contact: false, contact_label: '', contact_url: '' },
      appOrigin: 'https://app.example.com',
      orgId: 'o1',
      contentType: 'product',
      contentId: 'p1',
    });
    expect(merged).not.toContain('wg-desc-check');
    expect(approximateLiquidStripHtml(merged)).toContain('Mô tả sản phẩm thật');
    expect(buildHaravanProductBodyPlain(merged)).toBeNull();
    expect(resolveHaravanProductBodyPlainForPut(merged, 'mô tả cũ trên Haravan')).toBe(
      'mô tả cũ trên Haravan',
    );
  });

  it('resolveHaravanProductBodyPlainForPut — có merchant text → giữ nguyên existingBodyPlain', () => {
    const ph = '<p>Mô tả thật</p>' + '<img class="wg-block-placeholder" />';
    expect(resolveHaravanProductBodyPlainForPut(ph, 'mô tả cũ trên Haravan')).toBe('mô tả cũ trên Haravan');
    expect(resolveHaravanProductBodyPlainForPut(ph, null)).toBe('');
    expect(resolveHaravanProductBodyPlainForPut(ph, '')).toBe('');
  });

  it('resolveHaravanProductBodyPlainForPut — widget-only vẫn trả dấu chấm', () => {
    const ph = buildHaravanWidgetPlaceholderMarkup(
      'https://app.example.com',
      'o1',
      'product',
      '99',
      0,
      null,
      undefined,
    );
    const out = ensureHaravanDescriptionPassesStripHtml(ph, true);
    expect(resolveHaravanProductBodyPlainForPut(out, 'text cũ')).toBe('.');
  });

  it('stripAllHaravanWidgetSections gỡ anchor', () => {
    const withAnchor = `${WG_DESC_CHECK_MARKUP}\n<p>x</p>`;
    expect(stripAllHaravanWidgetSections(withAnchor)).toBe('<p>x</p>');
    expect(stripDescCheckMarkup(withAnchor)).toBe('<p>x</p>');
  });
});
