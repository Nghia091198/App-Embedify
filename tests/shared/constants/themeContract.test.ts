import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  isSupportedThemeContract,
  parseThemeRenderMode,
  SUPPORTED_THEME_CONTRACTS,
  THEME_BATCH_LIMIT_MAX,
  THEME_CARD_PRODUCT_ATTR,
  THEME_DECLARATION_ELEMENT_ID,
  ThemeRenderMode,
} from '@/shared/constants/themeContract';
import { extractThemeDeclarationFromHtml, parseThemeDeclaration } from '@/shared/schemas/theme';
import { buildConfigUpdate } from '@/server/widget/config/configUpdate';

const snippet = fs.readFileSync(path.resolve(__dirname, '../../../public/widget-snippet.js'), 'utf8');

const FOX_DECLARATION = {
  family: 'fox',
  version: '1.0.0',
  contract: 1,
  cardView: 'embedify-loop',
  batchLimit: 50,
  cartApi: 'FOX.cartAction',
};

describe('Hợp đồng theme: shared ⇄ widget-snippet.js', () => {
  it('snippet dùng đúng id khai báo, thuộc tính thẻ, chế độ render', () => {
    expect(snippet).toContain(`WG_THEME_DECLARATION_ID = '${THEME_DECLARATION_ELEMENT_ID}'`);
    expect(snippet).toContain(`WG_THEME_CARD_ATTR = '${THEME_CARD_PRODUCT_ATTR}'`);
    expect(snippet).toContain(`WG_THEME_RENDER_MODE = '${ThemeRenderMode.Theme}'`);
  });

  it('snippet hỗ trợ cùng phiên bản hợp đồng và cùng giới hạn batch', () => {
    expect(snippet).toContain(`WG_THEME_SUPPORTED_CONTRACTS = [${SUPPORTED_THEME_CONTRACTS.join(', ')}]`);
    expect(snippet).toContain(`WG_THEME_BATCH_MAX = ${THEME_BATCH_LIMIT_MAX}`);
  });

  it('giá trị hợp đồng không đổi (đã nằm trong theme FOX)', () => {
    expect(THEME_DECLARATION_ELEMENT_ID).toBe('embedify-theme');
    expect(THEME_CARD_PRODUCT_ATTR).toBe('data-emb-product-id');
    expect(ThemeRenderMode).toEqual({ Embedify: 'embedify', Theme: 'theme' });
  });
});

describe('parseThemeDeclaration', () => {
  it('khai báo của FOX hợp lệ', () => {
    expect(parseThemeDeclaration(FOX_DECLARATION)).toEqual(FOX_DECLARATION);
    expect(isSupportedThemeContract(parseThemeDeclaration(FOX_DECLARATION))).toBe(true);
  });

  it('thiếu / sai định dạng trường bắt buộc → null', () => {
    expect(parseThemeDeclaration(null)).toBeNull();
    expect(parseThemeDeclaration({ ...FOX_DECLARATION, family: 'FOX Fashion' })).toBeNull();
    expect(parseThemeDeclaration({ ...FOX_DECLARATION, cardView: '../etc' })).toBeNull();
    expect(parseThemeDeclaration({ ...FOX_DECLARATION, contract: 'abc' })).toBeNull();
  });

  it('batchLimit bị kẹp, mặc định 50', () => {
    expect(parseThemeDeclaration({ ...FOX_DECLARATION, batchLimit: 500 })?.batchLimit).toBe(50);
    expect(parseThemeDeclaration({ ...FOX_DECLARATION, batchLimit: undefined })?.batchLimit).toBe(50);
    expect(parseThemeDeclaration({ ...FOX_DECLARATION, batchLimit: 12 })?.batchLimit).toBe(12);
  });

  it('cartApi chỉ nhận đường dẫn thuộc tính thuần (chặn chèn code)', () => {
    expect(parseThemeDeclaration({ ...FOX_DECLARATION, cartApi: 'alert(1)' })?.cartApi).toBeNull();
    expect(parseThemeDeclaration({ ...FOX_DECLARATION, cartApi: 'a.b.c.d.e' })?.cartApi).toBeNull();
    expect(parseThemeDeclaration({ ...FOX_DECLARATION, cartApi: 'FOX.cartAction' })?.cartApi).toBe('FOX.cartAction');
  });

  it('hợp đồng phiên bản lạ → không được hỗ trợ', () => {
    expect(isSupportedThemeContract(parseThemeDeclaration({ ...FOX_DECLARATION, contract: 2 }))).toBe(false);
    expect(isSupportedThemeContract(null)).toBe(false);
  });
});

describe('extractThemeDeclarationFromHtml', () => {
  it('đọc từ <head> của storefront', () => {
    const html = `<html><head><title>x</title><script type="application/json" id="embedify-theme">${JSON.stringify(
      FOX_DECLARATION,
    )}</script></head><body></body></html>`;
    expect(extractThemeDeclarationFromHtml(html)).toEqual(FOX_DECLARATION);
  });

  it('không có khai báo / JSON hỏng → null', () => {
    expect(extractThemeDeclarationFromHtml('<html></html>')).toBeNull();
    expect(extractThemeDeclarationFromHtml('<script id="embedify-theme">{hỏng</script>')).toBeNull();
  });
});

describe('theme_render_mode', () => {
  it('giá trị lạ → embedify (mặc định an toàn)', () => {
    expect(parseThemeRenderMode('theme')).toBe('theme');
    expect(parseThemeRenderMode('xyz')).toBe('embedify');
    expect(parseThemeRenderMode(undefined)).toBe('embedify');
  });

  it('chỉ lưu giá trị hợp lệ', () => {
    expect(Object.fromEntries(buildConfigUpdate({ theme_render_mode: 'theme' }))).toEqual({ theme_render_mode: 'theme' });
    expect(Object.fromEntries(buildConfigUpdate({ theme_render_mode: 'hack' }))).toEqual({});
  });
});
