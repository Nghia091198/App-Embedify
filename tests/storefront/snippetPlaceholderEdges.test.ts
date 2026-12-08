import { afterEach, describe, expect, it } from 'vitest';
import {
  buildHaravanWidgetPlaceholderMarkup,
  buildWidgetPlaceholderSvgDataUri,
  encodeHaravanWidgetEmbedPayload,
  WG_EMBED_COMMENT_PREFIX,
} from '@/shared/lib/haravanWidgetPlaceholder.js';
import { createHarness, type Harness } from './snippetTracking/snippetHarness';

const APP = 'https://app.test';
const SKIN_SRC = buildWidgetPlaceholderSvgDataUri('Sản Phẩm Liên Quan', 'Hiển thị sản phẩm trên website khi xuất bản');
const PLACEHOLDER = buildHaravanWidgetPlaceholderMarkup(APP, 'o1', 'article', 'a1', 0, 'Sản Phẩm Liên Quan', 'b1');
const COMMENT = `<!--${WG_EMBED_COMMENT_PREFIX}${encodeHaravanWidgetEmbedPayload({ app: APP, org: 'o1', ct: 'article', cid: 'a1', bi: 0, bid: 'b1' })}-->`;

let harness: Harness | null = null;

function mount(bodyHtml: string): Harness {
  harness = createHarness({ bodyHtml });
  return harness;
}

afterEach(async () => {
  await harness?.close();
  harness = null;
});

const iframes = (h: Harness) => Array.from(h.doc.querySelectorAll('iframe[src*="widget-frame.html"]'));

function hiddenByStraySkinRule(h: Harness, img: Element): boolean {
  const style = h.doc.getElementById('wg-stray-skin-style');
  expect(style).not.toBeNull();
  const selectors = (style?.textContent ?? '').replace(/\{[^}]*\}\s*$/, '');
  return img.matches(selectors);
}

describe('widget-snippet: ảnh giữ chỗ lọt ra ngoài thân bài', () => {
  it('theme lấy ảnh giữ chỗ làm ảnh đầu bài / thumbnail: bản sao bị ẩn, block trong thân bài vẫn hiện', () => {
    const h = mount(
      `<div class="box-article-heading"><div class="background-img"><img id="cover" src="${SKIN_SRC}" alt="Tiêu đề bài"></div></div>` +
        `<div class="article-body">${PLACEHOLDER}</div>` +
        `<aside><img id="thumb" class="lazyload lazyloaded" src="${SKIN_SRC}"></aside>`,
    );
    expect(hiddenByStraySkinRule(h, h.doc.getElementById('cover')!)).toBe(true);
    expect(hiddenByStraySkinRule(h, h.doc.getElementById('thumb')!)).toBe(true);
    expect(iframes(h)).toHaveLength(1);
  });

  it('ảnh lazy-load chưa có src (chỉ có data-src) cũng bị ẩn', () => {
    const h = mount(`<aside><img id="lazy" class="lazyload" data-src="${SKIN_SRC}" src=""></aside>`);
    expect(hiddenByStraySkinRule(h, h.doc.getElementById('lazy')!)).toBe(true);
  });

  it('không đụng ảnh thường của bài hay SVG khác của theme', () => {
    const h = mount(
      `<img id="photo" src="https://cdn.test/a.jpg"><img id="icon" src="data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C%2Fsvg%3E">`,
    );
    expect(hiddenByStraySkinRule(h, h.doc.getElementById('photo')!)).toBe(false);
    expect(hiddenByStraySkinRule(h, h.doc.getElementById('icon')!)).toBe(false);
  });
});

describe('widget-snippet: ảnh giữ chỗ bị mất class', () => {
  it('ảnh ngay sau comment cấu hình vẫn được nhận và thay bằng block', () => {
    const h = mount(`<div class="article-body"><p>Mở bài</p>${COMMENT}<p><img src="${SKIN_SRC}" alt="Sản Phẩm Liên Quan"></p></div>`);
    expect(iframes(h)).toHaveLength(1);
    expect(new URL(iframes(h)[0]!.getAttribute('src') ?? '').searchParams.get('cid')).toBe('a1');
  });

  it('bản sao ở xa comment (sidebar, chân trang) không bị nhận nhầm thành chỗ đặt block', () => {
    const filler = Array.from({ length: 20 }, (_, i) => `<p>Đoạn ${i}</p>`).join('');
    const h = mount(`<div class="article-body">${COMMENT}${filler}</div><aside><img id="far" src="${SKIN_SRC}"></aside>`);
    expect(h.doc.getElementById('far')?.classList.contains('wg-block-placeholder')).toBe(false);
    expect(iframes(h).every((frame) => !frame.closest('aside'))).toBe(true);
  });
});

describe('widget-snippet: các trường hợp khác', () => {
  it('cùng một block bị chèn 2 lần vào bài: chỉ hiện 1 block', () => {
    const h = mount(`<div class="article-body">${PLACEHOLDER}<p>Giữa bài</p>${PLACEHOLDER}</div>`);
    expect(iframes(h)).toHaveLength(1);
  });

  it('mất cả data-wg-* lẫn comment cấu hình: trang tải xong thì ẩn khung giữ chỗ (trước đó vẫn chờ cấu hình)', () => {
    const h = mount(`<div class="article-body"><img id="orphan" class="wg-block-placeholder wg-ph-skin" src="${SKIN_SRC}"></div>`);
    const orphan = () => h.doc.getElementById('orphan');
    expect(orphan()?.getAttribute('data-wg-slot-hidden')).toBeNull();
    Object.defineProperty(h.doc, 'readyState', { configurable: true, value: 'complete' });
    h.win.dispatchEvent(new h.win.Event('load'));
    expect(iframes(h)).toHaveLength(0);
    expect(orphan()?.getAttribute('data-wg-slot-hidden')).toBe('1');
  });

  it('nội dung tải sau (xem nhanh, popup): block vẫn được gắn khi phần tử mới xuất hiện', async () => {
    const h = mount('<div id="modal"></div>');
    expect(iframes(h)).toHaveLength(0);
    h.doc.getElementById('modal')!.innerHTML = PLACEHOLDER;
    await new Promise<void>((done) => {
      h.win.setTimeout(done, 80);
    });
    await h.settle();
    expect(iframes(h)).toHaveLength(1);
  });
});
