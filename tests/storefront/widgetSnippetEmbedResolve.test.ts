/** @vitest-environment happy-dom */
import { describe, expect, it } from 'vitest';
import { encodeHaravanWidgetEmbedPayload, WG_EMBED_COMMENT_PREFIX } from '@/shared/lib/haravanWidgetPlaceholder.js';
import {
  findEmbedConfigWalkingBack,
  findPlaceholderAfterComment,
  readPlaceholderInjectConfig,
} from '@/storefront/widgetSnippetEmbedResolve.js';

function htmlToDoc(html: string): Document {
  return new DOMParser().parseFromString(`<div id="root">${html}</div>`, 'text/html');
}

describe('widgetSnippetEmbedResolve', () => {
  it('đọc data-wg-* trực tiếp', () => {
    const doc = htmlToDoc(
      '<img class="wg-block-placeholder" data-wg-app="https://app.test" data-wg-ct="article" data-wg-cid="1" data-wg-org="o1" data-wg-block="0" />',
    );
    const img = doc.querySelector('.wg-block-placeholder')!;
    expect(readPlaceholderInjectConfig(img)).toEqual({
      ok: true,
      blockIndex: '0',
      app: 'https://app.test',
      ct: 'article',
      cid: '1',
      org: 'o1',
      bid: '',
    });
  });

  it('embed comment là previousSibling của img', () => {
    const b64 = encodeHaravanWidgetEmbedPayload({
      app: 'https://app.test',
      org: 'o1',
      ct: 'page',
      cid: 'c1',
      bi: 2,
    });
    const doc = htmlToDoc(
      `<!--${WG_EMBED_COMMENT_PREFIX}${b64}--><img class="wg-block-placeholder" />`,
    );
    const img = doc.querySelector('.wg-block-placeholder')!;
    expect(readPlaceholderInjectConfig(img)).toMatchObject({
      ok: true,
      app: 'https://app.test',
      ct: 'page',
      cid: 'c1',
      blockIndex: '2',
    });
  });

  it('embed comment ngoài thẻ p bọc img (Haravan)', () => {
    const b64 = encodeHaravanWidgetEmbedPayload({
      app: 'https://shop.app',
      org: 'org9',
      ct: 'article',
      cid: 'art1',
      bi: 0,
      bid: 'blog1',
    });
    const doc = htmlToDoc(
      `<!--wg:iframe-widget:0--><!--${WG_EMBED_COMMENT_PREFIX}${b64}--><p><img class="wg-block-placeholder wg-ph-skin" /></p><!--/wg:iframe-widget:0-->`,
    );
    const img = doc.querySelector('.wg-block-placeholder')!;
    const cfg = readPlaceholderInjectConfig(img);
    expect(cfg).toMatchObject({
      ok: true,
      app: 'https://shop.app',
      org: 'org9',
      ct: 'article',
      cid: 'art1',
      bid: 'blog1',
    });
  });

  it('findEmbedConfigWalkingBack từ img trong p', () => {
    const b64 = encodeHaravanWidgetEmbedPayload({
      app: 'https://a',
      org: 'o',
      ct: 'product',
      cid: 'p1',
      bi: 1,
    });
    const doc = htmlToDoc(
      `<!--${WG_EMBED_COMMENT_PREFIX}${b64}--><p><span></span><img id="ph" /></p>`,
    );
    const img = doc.getElementById('ph')!;
    expect(findEmbedConfigWalkingBack(img)?.ct).toBe('product');
  });

  it('decode khi bi là string trong JSON', () => {
    const b64 = encodeHaravanWidgetEmbedPayload({
      app: 'https://a',
      org: 'o',
      ct: 'page',
      cid: '1',
      bi: 0,
    });
    const doc = htmlToDoc(
      `<!--${WG_EMBED_COMMENT_PREFIX}${b64}--><img class="wg-block-placeholder" />`,
    );
    const img = doc.querySelector('.wg-block-placeholder')!;
    expect(readPlaceholderInjectConfig(img)).toMatchObject({ ok: true, blockIndex: '0' });
  });

  it('findPlaceholderAfterComment — comment trước p>img', () => {
    const doc = htmlToDoc(
      `<!--${WG_EMBED_COMMENT_PREFIX}dummy--><p><img class="wg-block-placeholder" /></p>`,
    );
    const root = doc.getElementById('root')!;
    const comment = [...root.childNodes].find((n) => n.nodeType === 8) as Comment;
    const ph = findPlaceholderAfterComment(comment);
    expect(ph?.classList.contains('wg-block-placeholder')).toBe(true);
  });
});
