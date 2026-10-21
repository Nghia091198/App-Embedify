import { describe, expect, it } from 'vitest';
import {
  WG_EMBED_COMMENT_PREFIX,
  buildHaravanWidgetPlaceholderMarkup,
  buildWidgetPlaceholderSvgDataUri,
  decodeHaravanWidgetEmbedPayload,
  encodeHaravanWidgetEmbedPayload,
} from '@/shared/lib/haravanWidgetPlaceholder.js';
import { stripIframeWidgetSection } from '@/shared/lib/mergeBodyForHaravan.js';

describe('encodeHaravanWidgetEmbedPayload / decodeHaravanWidgetEmbedPayload', () => {
  it('roundtrip ASCII', () => {
    const b64 = encodeHaravanWidgetEmbedPayload({
      app: 'https://app.example.com/',
      org: 'o1',
      ct: 'page',
      cid: 'c99',
      bi: 2,
    });
    expect(b64).not.toContain('+');
    expect(b64).not.toContain('/');
    expect(decodeHaravanWidgetEmbedPayload(b64)).toEqual({
      v: 1,
      app: 'https://app.example.com',
      org: 'o1',
      ct: 'page',
      cid: 'c99',
      bi: 2,
    });
  });

  it('roundtrip có bid', () => {
    const b64 = encodeHaravanWidgetEmbedPayload({
      app: 'https://x',
      org: 'o',
      ct: 'article',
      cid: 'a1',
      bi: 0,
      bid: 'blog42',
    });
    expect(decodeHaravanWidgetEmbedPayload(b64)).toMatchObject({
      bid: 'blog42',
      bi: 0,
    });
  });

  it('decode garbage → null', () => {
    expect(decodeHaravanWidgetEmbedPayload('!!!')).toBeNull();
  });

  it('roundtrip Unicode trong cid', () => {
    const b64 = encodeHaravanWidgetEmbedPayload({
      app: 'https://app.example.com',
      org: 'o',
      ct: 'page',
      cid: 'việt-nam',
      bi: 1,
    });
    expect(decodeHaravanWidgetEmbedPayload(b64)?.cid).toBe('việt-nam');
  });
});

describe('buildHaravanWidgetPlaceholderMarkup', () => {
  it('chứa marker, embed comment và data attrs', () => {
    const html = buildHaravanWidgetPlaceholderMarkup(
      'https://cdn.app/',
      'org1',
      'article',
      'art9',
      1,
      'Tiêu đề',
      'bid88',
    );
    expect(html).toContain('<!--wg:iframe-widget:1-->');
    expect(html).toContain('<!--/wg:iframe-widget:1-->');
    expect(html).toContain(`<!--${WG_EMBED_COMMENT_PREFIX}`);
    expect(html).toContain('data-wg-app="https://cdn.app"');
    expect(html).toContain('data-wg-bid="bid88"');
    expect(html).toContain('class="wg-block-placeholder wg-ph-skin');
    expect(html).toContain('<img ');
    expect(html).toContain('data:image/svg+xml');
    expect(html).toContain('wg-widget-embed');
    expect(html).not.toMatch(/<svg[\s>]/i);
    expect(html).not.toMatch(/<canvas[\s>]/i);
    expect(html).toContain('Tiêu đề');
    expect(html).toContain('wg-editor-caret--before');
    expect(html).toContain('wg-editor-caret--after');
    expect(html).not.toContain('<table');
    expect(html).not.toContain('mceNonEditable');
  });

  it('SVG data URI chứa tiêu đề', () => {
    const uri = buildWidgetPlaceholderSvgDataUri('Block A', 'Phụ đề');
    expect(uri).toMatch(/^data:image\/svg\+xml/);
    expect(decodeURIComponent(uri)).toContain('Block A');
    expect(decodeURIComponent(uri)).toContain('Phụ đề');
  });

  it('page không có data-wg-bid', () => {
    const html = buildHaravanWidgetPlaceholderMarkup(
      'https://a',
      'o',
      'page',
      'c1',
      0,
      null,
      undefined,
    );
    expect(html).not.toContain('data-wg-bid');
  });
});

describe('stripIframeWidgetSection', () => {
  it('gỡ block có embed comment', () => {
    const inner = buildHaravanWidgetPlaceholderMarkup(
      'https://app',
      'org',
      'page',
      'cid',
      0,
      null,
      undefined,
    );
    const full = `<p>x</p>\n${inner}\n<p>y</p>`;
    const out = stripIframeWidgetSection(full);
    expect(out).not.toContain('wg:embed:v1');
    expect(out).not.toContain('wg-block-placeholder');
    expect(out).toContain('<p>x</p>');
    expect(out).toContain('<p>y</p>');
  });
});
