// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const STYLESHEET_HREF = 'https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz';

interface FakeFace {
  family: string;
  status: FontFaceLoadStatus;
}

function fakeFonts(faces: FakeFace[], load: () => Promise<unknown>) {
  return {
    forEach: (callback: (face: FakeFace) => void) => faces.forEach(callback),
    load: vi.fn(load),
  };
}

function addStylesheet(): HTMLLinkElement {
  const link = document.createElement('link');
  link.setAttribute('href', STYLESHEET_HREF);
  document.head.appendChild(link);
  return link;
}

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  document.head.querySelectorAll('link').forEach((link) => link.remove());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function renderIcon() {
  const { Icon } = await import('@/client/components/ui/Icon');
  await act(async () => root.render(<Icon name="check" className="text-[18px]" />));
}

function stubFonts(fonts: ReturnType<typeof fakeFonts>) {
  Object.defineProperty(document, 'fonts', { value: fonts, configurable: true });
}

describe('Icon chờ font Material Symbols', () => {
  it('font chưa tải xong: hiện vòng xoay cùng cỡ, không hiện chữ tên icon', async () => {
    addStylesheet();
    stubFonts(fakeFonts([{ family: '"Material Symbols Rounded"', status: 'unloaded' }], () => new Promise(() => undefined)));
    await renderIcon();
    const loading = host.querySelector('[data-icon-loading]');
    expect(loading).not.toBeNull();
    expect(loading?.className).toContain('text-[18px]');
    expect(loading?.querySelector('.animate-spin')).not.toBeNull();
    expect(host.textContent).not.toContain('check');
  });

  it('font tải xong thì thay vòng xoay bằng icon', async () => {
    addStylesheet();
    let finish: (value: unknown) => void = () => undefined;
    const fonts = fakeFonts([{ family: 'Material Symbols Rounded', status: 'unloaded' }], () => new Promise((resolve) => (finish = resolve)));
    stubFonts(fonts);
    await renderIcon();
    expect(fonts.load).toHaveBeenCalledWith('24px "Material Symbols Rounded"');
    await act(async () => finish([]));
    expect(host.querySelector('[data-icon-loading]')).toBeNull();
    expect(host.querySelector('.material-symbols-rounded')?.textContent).toBe('check');
  });

  it('font đã có sẵn trong bộ nhớ đệm thì hiện icon ngay', async () => {
    addStylesheet();
    stubFonts(fakeFonts([{ family: 'Material Symbols Rounded', status: 'loaded' }], () => Promise.resolve([])));
    await renderIcon();
    expect(host.querySelector('.material-symbols-rounded')?.textContent).toBe('check');
  });

  it('font tải lỗi thì vẫn hiện icon (dạng chữ) để không kẹt vòng xoay', async () => {
    addStylesheet();
    stubFonts(fakeFonts([{ family: 'Material Symbols Rounded', status: 'unloaded' }], () => Promise.reject(new Error('blocked'))));
    await renderIcon();
    expect(host.querySelector('[data-icon-loading]')).toBeNull();
  });

  it('quá 6 giây chưa tải xong thì thôi chờ', async () => {
    addStylesheet();
    stubFonts(fakeFonts([{ family: 'Material Symbols Rounded', status: 'unloaded' }], () => new Promise(() => undefined)));
    await renderIcon();
    expect(host.querySelector('[data-icon-loading]')).not.toBeNull();
    await act(async () => vi.advanceTimersByTime(6000));
    expect(host.querySelector('[data-icon-loading]')).toBeNull();
  });

  it('stylesheet chưa nạp: chờ stylesheet rồi mới tải font', async () => {
    const link = addStylesheet();
    const faces: FakeFace[] = [];
    let finish: (value: unknown) => void = () => undefined;
    const fonts = fakeFonts(faces, () => new Promise((resolve) => (finish = resolve)));
    stubFonts(fonts);
    await renderIcon();
    expect(host.querySelector('[data-icon-loading]')).not.toBeNull();
    expect(fonts.load).not.toHaveBeenCalled();
    faces.push({ family: 'Material Symbols Rounded', status: 'unloaded' });
    await act(async () => link.dispatchEvent(new Event('load')));
    expect(fonts.load).toHaveBeenCalled();
    await act(async () => finish([]));
    expect(host.querySelector('.material-symbols-rounded')).not.toBeNull();
  });

  it('không có stylesheet icon (môi trường test) thì hiện icon ngay', async () => {
    stubFonts(fakeFonts([], () => Promise.resolve([])));
    await renderIcon();
    expect(host.querySelector('.material-symbols-rounded')?.textContent).toBe('check');
  });
});
