import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  EMBED_CLASS,
  EMBED_DATA_ATTR,
  EMBED_MARKER,
  EMBED_PUBLIC_PATH,
  iframeWidgetEnd,
  iframeWidgetStart,
  STOREFRONT_REQUIRED_TOKENS,
} from '@/shared/constants/embedContract';
import { buildHaravanWidgetPlaceholderMarkup } from '@/shared/lib/haravanWidgetPlaceholder';
import { hasHaravanWidgetMarkupInHtml, stripAllHaravanWidgetSections } from '@/shared/lib/mergeBodyForHaravan';
import { WG_DESC_CHECK_MARKUP } from '@/shared/lib/haravanProductDescription';

const PUBLIC_DIR = path.resolve(__dirname, '../../../public');
const snippetSource = fs.readFileSync(path.join(PUBLIC_DIR, 'widget-snippet.js'), 'utf8');

const placeholder = buildHaravanWidgetPlaceholderMarkup(
  'https://app.example.com',
  'org-1',
  'article',
  'c-9',
  2,
  'Tiêu đề',
  'b-7',
);

describe('Hợp đồng embed: server ⇄ widget-snippet.js (đã nằm trên shop đang chạy)', () => {
  it.each(STOREFRONT_REQUIRED_TOKENS)('widget-snippet.js nhận ra "%s"', (token) => {
    expect(snippetSource).toContain(token);
  });

  it.each(STOREFRONT_REQUIRED_TOKENS)('markup server sinh ra có chứa "%s" (nếu áp dụng cho placeholder)', (token) => {
    const writtenByPlaceholder = token !== EMBED_CLASS.DESC_CHECK;
    const html = writtenByPlaceholder ? placeholder : WG_DESC_CHECK_MARKUP;
    expect(html).toContain(token);
  });

  it('giá trị hợp đồng không đổi (đổi = widget trên shop cũ ngừng hiển thị)', () => {
    expect(EMBED_MARKER).toEqual({
      IFRAME_WIDGET: 'wg:iframe-widget',
      WIDGET_BLOCKS: 'wg:widget-blocks',
      DESC_CHECK: 'wg:desc-check',
      EMBED_V1_PREFIX: 'wg:embed:v1:',
    });
    expect(EMBED_CLASS.PLACEHOLDER).toBe('wg-block-placeholder');
    expect(EMBED_DATA_ATTR.APP).toBe('data-wg-app');
    expect(EMBED_PUBLIC_PATH).toEqual({ SNIPPET: '/widget-snippet.js', FRAME: '/widget-frame.html' });
    expect(iframeWidgetStart(3)).toBe('<!--wg:iframe-widget:3-->');
    expect(iframeWidgetEnd(3)).toBe('<!--/wg:iframe-widget:3-->');
  });

  it('file public mà ScriptTag trỏ vào vẫn tồn tại', () => {
    for (const p of Object.values(EMBED_PUBLIC_PATH)) {
      expect(fs.existsSync(path.join(PUBLIC_DIR, p))).toBe(true);
    }
  });

  it('server nhận ra và gỡ sạch chính markup nó sinh ra', () => {
    const body = `<p>Mô tả</p>\n${placeholder}\n${WG_DESC_CHECK_MARKUP}`;
    expect(hasHaravanWidgetMarkupInHtml(body)).toBe(true);
    const cleaned = stripAllHaravanWidgetSections(body);
    expect(cleaned).toBe('<p>Mô tả</p>');
    expect(hasHaravanWidgetMarkupInHtml(cleaned)).toBe(false);
  });
});
