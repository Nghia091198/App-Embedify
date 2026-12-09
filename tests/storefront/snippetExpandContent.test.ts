import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildHaravanWidgetPlaceholderMarkup } from '@/shared/lib/haravanWidgetPlaceholder.js';
import { APP_ORIGIN, createHarness, type FakeFrame, type Harness } from './snippetTracking/snippetHarness';

const PREVIEW_MARGIN_PX = 16;
const PRELOAD_HEIGHT_PX = 1;
const NOTIFY_SETTLE_MS = 250;
const SNIPPET_REPING_SETTLE_MS = 450;

let harness: Harness | null = null;

afterEach(async () => {
  await harness?.close();
  harness = null;
});

type ApplyHeight = (frame: Element, height: number) => void;

function mount(bodyHtml: string): Harness {
  harness = createHarness({ bodyHtml });
  return harness;
}

function byId(h: Harness, id: string): HTMLElement {
  const el = h.doc.getElementById(id);
  expect(el, `#${id}`).not.toBeNull();
  return el as HTMLElement;
}

function stubContentHeight(el: HTMLElement, px: number): void {
  Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => px });
}

function applyHeight(h: Harness): ApplyHeight {
  return (h.win as unknown as { wgOnIframeHeightApplied: ApplyHeight }).wgOnIframeHeightApplied;
}

const frameHtml = (height = 200) =>
  `<iframe id="frame" src="${APP_ORIGIN}/widget-frame.html?bi=0" style="height:${height}px"></iframe>`;

const wait = (h: Harness, ms: number) => new Promise<void>((resolve) => h.win.setTimeout(resolve, ms));

function countNotifications(h: Harness) {
  const counts = { resize: 0, blockResize: 0 };
  h.win.addEventListener('resize', () => counts.resize++);
  h.doc.addEventListener('wg:block-resize', () => counts.blockResize++);
  return counts;
}

describe('snippet "Xem thêm" — khung theme đang mở hết (chiều cao đặt cứng = chiều cao nội dung)', () => {
  it('max-height inline: block cao lên thì khung nới đúng phần chênh lệch', () => {
    const h = mount(`<div id="wrap" style="max-height:500px;overflow:hidden"><p>Mô tả</p>${frameHtml()}</div>`);
    stubContentHeight(byId(h, 'wrap'), 500);
    applyHeight(h)(byId(h, 'frame'), 650);
    expect(byId(h, 'frame').style.height).toBe('650px');
    expect(byId(h, 'wrap').style.maxHeight).toBe('950px');
  });

  it('height inline: block thấp đi thì khung co lại', () => {
    const h = mount(`<div id="wrap" style="height:400px;overflow:hidden">${frameHtml()}</div>`);
    stubContentHeight(byId(h, 'wrap'), 400);
    applyHeight(h)(byId(h, 'frame'), 150);
    expect(byId(h, 'wrap').style.height).toBe('350px');
  });

  it('khung đặt cả max-height và height bằng nội dung: chỉnh cả hai', () => {
    const h = mount(`<div id="wrap" style="height:300px;max-height:300px;overflow:hidden">${frameHtml()}</div>`);
    stubContentHeight(byId(h, 'wrap'), 300);
    applyHeight(h)(byId(h, 'frame'), 260);
    expect(byId(h, 'wrap').style.height).toBe('360px');
    expect(byId(h, 'wrap').style.maxHeight).toBe('360px');
  });

  it('theme làm tròn chiều cao: lệch tới 2px vẫn tính là đang mở hết', () => {
    const h = mount(`<div id="wrap" style="max-height:502px;overflow:hidden">${frameHtml()}</div>`);
    stubContentHeight(byId(h, 'wrap'), 500);
    applyHeight(h)(byId(h, 'frame'), 300);
    expect(byId(h, 'wrap').style.maxHeight).toBe('602px');
  });

  it('nhiều lớp khung lồng nhau cùng mở hết: lớp nào cũng được nới', () => {
    const h = mount(
      `<div id="outer" style="max-height:800px"><div id="inner" style="max-height:600px">${frameHtml()}</div></div>`,
    );
    stubContentHeight(byId(h, 'outer'), 800);
    stubContentHeight(byId(h, 'inner'), 600);
    applyHeight(h)(byId(h, 'frame'), 300);
    expect(byId(h, 'outer').style.maxHeight).toBe('900px');
    expect(byId(h, 'inner').style.maxHeight).toBe('700px');
  });

  it('block thấp đi quá mức: chiều cao khung không âm', () => {
    const h = mount(`<div id="wrap" style="height:50px">${frameHtml(200)}</div>`);
    stubContentHeight(byId(h, 'wrap'), 50);
    applyHeight(h)(byId(h, 'frame'), 48);
    expect(byId(h, 'wrap').style.height).toBe('0px');
  });
});

describe('snippet "Xem thêm" — các khung KHÔNG được đụng tới', () => {
  it('khung đang thu gọn (max-height nhỏ hơn nội dung): giữ nguyên để nút "Xem thêm" vẫn hoạt động', () => {
    const h = mount(`<div id="wrap" style="max-height:300px;overflow:hidden">${frameHtml()}</div>`);
    stubContentHeight(byId(h, 'wrap'), 900);
    applyHeight(h)(byId(h, 'frame'), 650);
    expect(byId(h, 'wrap').style.maxHeight).toBe('300px');
  });

  it('lệch quá 2px so với nội dung: không coi là đang mở hết', () => {
    const h = mount(`<div id="wrap" style="max-height:503px">${frameHtml()}</div>`);
    stubContentHeight(byId(h, 'wrap'), 500);
    applyHeight(h)(byId(h, 'frame'), 300);
    expect(byId(h, 'wrap').style.maxHeight).toBe('503px');
  });

  it.each(['none', '100%', '50vh', '20em', 'calc(100px + 2rem)'])('giá trị không phải px (%s): giữ nguyên', (value) => {
    const h = mount(`<div id="wrap" style="max-height:${value}">${frameHtml()}</div>`);
    stubContentHeight(byId(h, 'wrap'), 0);
    const before = byId(h, 'wrap').style.maxHeight;
    applyHeight(h)(byId(h, 'frame'), 300);
    expect(byId(h, 'wrap').style.maxHeight).toBe(before);
  });

  it('khung thu gọn bằng class CSS (không có style inline): không ghi thêm style inline', () => {
    const h = mount(
      `<style>.desc{max-height:200px;overflow:hidden}</style><div id="wrap" class="desc">${frameHtml()}</div>`,
    );
    stubContentHeight(byId(h, 'wrap'), 200);
    applyHeight(h)(byId(h, 'frame'), 300);
    expect(byId(h, 'wrap').getAttribute('style')).toBeNull();
  });

  it('lớp ngoài đang thu gọn, lớp trong mở hết: chỉ nới lớp trong', () => {
    const h = mount(
      `<div id="outer" style="max-height:300px;overflow:hidden"><div id="inner" style="max-height:600px">${frameHtml()}</div></div>`,
    );
    stubContentHeight(byId(h, 'outer'), 600);
    stubContentHeight(byId(h, 'inner'), 600);
    applyHeight(h)(byId(h, 'frame'), 300);
    expect(byId(h, 'outer').style.maxHeight).toBe('300px');
    expect(byId(h, 'inner').style.maxHeight).toBe('700px');
  });

  it('chỉ xét tối đa 10 lớp cha gần nhất; lớp xa hơn giữ nguyên', () => {
    const levels = 11;
    let html = frameHtml();
    for (let i = 1; i <= levels; i += 1) html = `<div id="lv${i}" style="max-height:${1000 + i}px">${html}</div>`;
    const h = mount(html);
    for (let i = 1; i <= levels; i += 1) stubContentHeight(byId(h, `lv${i}`), 1000 + i);
    applyHeight(h)(byId(h, 'frame'), 300);
    expect(byId(h, 'lv1').style.maxHeight).toBe('1101px');
    expect(byId(h, 'lv10').style.maxHeight).toBe('1110px');
    expect(byId(h, 'lv11').style.maxHeight).toBe('1011px');
  });

  it('không chỉnh body dù body có chiều cao inline', () => {
    const h = mount(frameHtml());
    h.doc.body.style.height = '900px';
    stubContentHeight(h.doc.body as HTMLElement, 900);
    applyHeight(h)(byId(h, 'frame'), 300);
    expect(h.doc.body.style.height).toBe('900px');
  });

  it('block không nằm trong khung nào: vẫn đổi chiều cao bình thường, không lỗi', () => {
    const h = mount(frameHtml());
    expect(() => applyHeight(h)(byId(h, 'frame'), 320)).not.toThrow();
    expect(byId(h, 'frame').style.height).toBe('320px');
  });
});

describe('snippet "Xem thêm" — báo theme đo lại', () => {
  it('chiều cao đổi: phát resize + wg:block-resize đúng 1 lần dù đổi liên tiếp; không đổi thì không phát', async () => {
    const h = mount(`<div id="wrap">${frameHtml()}</div>`);
    const counts = countNotifications(h);
    applyHeight(h)(byId(h, 'frame'), 200);
    await wait(h, NOTIFY_SETTLE_MS);
    expect(counts).toEqual({ resize: 0, blockResize: 0 });
    applyHeight(h)(byId(h, 'frame'), 480);
    applyHeight(h)(byId(h, 'frame'), 520);
    await wait(h, NOTIFY_SETTLE_MS);
    expect(counts).toEqual({ resize: 1, blockResize: 1 });
  });

  it('wg:block-resize nổi bọt lên document để theme lắng nghe ở một chỗ', async () => {
    const h = mount(frameHtml());
    const listener = vi.fn();
    h.doc.addEventListener('wg:block-resize', listener);
    applyHeight(h)(byId(h, 'frame'), 333);
    await wait(h, NOTIFY_SETTLE_MS);
    expect(listener).toHaveBeenCalledTimes(1);
    expect((listener.mock.calls[0]?.[0] as Event).bubbles).toBe(true);
  });
});

describe('snippet "Xem thêm" — luồng thật: placeholder → iframe tải xong → báo chiều cao', () => {
  const PLACEHOLDER = buildHaravanWidgetPlaceholderMarkup(APP_ORIGIN, 'o1', 'product', 'p1', 0, 'Sản phẩm liên quan');

  function mountPlaceholderIn(wrapperStyle: string, contentHeight: number) {
    const h = mount(`<div id="wrap" style="${wrapperStyle}"><p>Mô tả sản phẩm</p>${PLACEHOLDER}</div>`);
    stubContentHeight(byId(h, 'wrap'), contentHeight);
    const iframe = h.doc.querySelector('iframe[src*="widget-frame.html"]') as HTMLIFrameElement;
    expect(iframe).not.toBeNull();
    const source = { postMessage: vi.fn() };
    Object.defineProperty(iframe, 'contentWindow', { configurable: true, value: source });
    const frame: FakeFrame = { iframe, source };
    return { h, frame, wrap: byId(h, 'wrap') };
  }

  it('block hiện ra trong khung đang mở hết: khung nới thêm đúng chiều cao block + lề', () => {
    const { h, frame, wrap } = mountPlaceholderIn('max-height:400px;overflow:hidden', 400);
    expect(frame.iframe.style.height).toBe(`${PRELOAD_HEIGHT_PX}px`);
    h.postFromFrame(frame, { type: 'wg-frame-ready', height: 500 });
    expect(frame.iframe.style.height).toBe('500px');
    expect(wrap.style.maxHeight).toBe(`${400 + 500 + 2 * PREVIEW_MARGIN_PX - PRELOAD_HEIGHT_PX}px`);
  });

  it('block hiện ra trong khung đang thu gọn: khung giữ nguyên, theme được báo để hiện nút "Xem thêm"', async () => {
    const { h, frame, wrap } = mountPlaceholderIn('max-height:200px;overflow:hidden', 800);
    const counts = countNotifications(h);
    h.postFromFrame(frame, { type: 'wg-frame-ready', height: 500 });
    await wait(h, NOTIFY_SETTLE_MS);
    expect(wrap.style.maxHeight).toBe('200px');
    expect(counts.blockResize).toBe(1);
  });

  it('block đổi chiều cao sau khi hiện (ảnh tải xong, đổi slider): khung mở hết nới tiếp', () => {
    const { h, frame, wrap } = mountPlaceholderIn('max-height:400px', 400);
    h.postFromFrame(frame, { type: 'wg-frame-ready', height: 500 });
    stubContentHeight(wrap, Number.parseFloat(wrap.style.maxHeight));
    h.postFromFrame(frame, { type: 'wg-widget-frame-resize', height: 620 });
    expect(frame.iframe.style.height).toBe('620px');
    expect(wrap.style.maxHeight).toBe(`${400 + 620 + 2 * PREVIEW_MARGIN_PX - PRELOAD_HEIGHT_PX}px`);
  });

  it('không lặp vô hạn: resize do snippet phát → hỏi lại chiều cao → frame trả cùng số → không phát thêm', async () => {
    const { h, frame } = mountPlaceholderIn('', 0);
    const counts = countNotifications(h);
    h.postFromFrame(frame, { type: 'wg-frame-ready', height: 500 });
    await wait(h, SNIPPET_REPING_SETTLE_MS);
    expect(counts.resize).toBe(1);
    expect(frame.source.postMessage).toHaveBeenCalledWith({ type: 'wg-request-height' }, '*');
    h.postFromFrame(frame, { type: 'wg-widget-frame-resize', height: 500 });
    await wait(h, NOTIFY_SETTLE_MS);
    expect(counts.resize).toBe(1);
  });

  it('tin nhắn từ nguồn lạ không đổi chiều cao block hay khung', () => {
    const { h, frame, wrap } = mountPlaceholderIn('max-height:400px', 400);
    h.postFromFrame(frame, { type: 'wg-frame-ready', height: 500 });
    const before = wrap.style.maxHeight;
    h.postFromStranger({ type: 'wg-widget-frame-resize', height: 5000 });
    expect(frame.iframe.style.height).toBe('500px');
    expect(wrap.style.maxHeight).toBe(before);
  });
});
