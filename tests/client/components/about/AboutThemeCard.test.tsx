// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AboutThemeCard } from '@/client/components/about/AboutThemeCard';
import type { ThemeStatusState } from '@/client/hooks/useThemeStatus';
import type { RecommendedTheme, ThemePreviewImages } from '@/client/types/content';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DESKTOP_URL = 'https://cdn.example.com/fox-desktop.jpg';
const MOBILE_URL = 'https://cdn.example.com/fox-mobile.jpg';

function theme(preview: Partial<ThemePreviewImages> = {}, priceVnd: number | null = null): RecommendedTheme {
  return {
    name: 'FOX Fashion',
    family: 'fox',
    url: 'https://themes.haravan.com/fox-fashion',
    preview: { desktop: null, mobile: null, ...preview },
    priceVnd,
    description: 'Mô tả',
    points: ['Điểm 1'],
  };
}

const themeState: ThemeStatusState = { status: null, loading: false, recheck: vi.fn() };

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

async function render(value: RecommendedTheme) {
  await act(async () => root.render(<AboutThemeCard theme={value} themeState={themeState} />));
}

function tabs(): HTMLButtonElement[] {
  return [...host.querySelectorAll<HTMLButtonElement>('[role="tablist"] [role="tab"]')];
}

function shownDevice(): string | null {
  return host.querySelector('[data-device]')?.getAttribute('data-device') ?? null;
}

function placeholderCells(): number {
  return host.querySelector('article > [aria-hidden]')?.children.length ?? 0;
}

async function failImage() {
  const image = host.querySelector('img');
  await act(async () => image?.dispatchEvent(new Event('error')));
}

describe('AboutThemeCard: giá theme', () => {
  it('có giá thì hiện giá trên Haravan và giá mua trực tiếp giảm 15%, ngay dưới nút xem theme', async () => {
    await render(theme({}, 2_000_000));
    const price = host.querySelector('[aria-label="Giá theme"]');
    expect(price?.textContent).toContain('Giá hiện tại trên Haravan: 2.000.000đ');
    expect(price?.textContent).toContain('Khi bạn mua trực tiếp và không cần xuất hóa đơn sẽ được giảm ngay 15%, còn 1.700.000đ');
    const viewButton = [...host.querySelectorAll('a')].find((anchor) => anchor.textContent?.includes('trên Haravan'));
    expect(viewButton?.parentElement?.nextElementSibling).toBe(price);
  });

  it('có link Zalo để mua trực tiếp, mở tab mới', async () => {
    await render(theme({}, 2_000_000));
    const link = host.querySelector('[aria-label="Giá theme"] a');
    expect(link?.textContent).toContain('Nhắn Zalo để mua');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toContain('noopener');
  });

  it('khối giá nổi bật: viền đậm, chữ cỡ base, giá to, giá sau giảm to nhất', async () => {
    await render(theme({}, 2_000_000));
    const price = host.querySelector('[aria-label="Giá theme"]');
    expect(price?.className).toContain('border-2');
    expect(price?.className).toContain('text-base');
    const amounts = [...(price?.querySelectorAll('strong') ?? [])];
    expect(amounts.map((node) => node.textContent)).toEqual(['2.000.000đ', '1.700.000đ']);
    expect(amounts[0]?.className).toContain('text-xl');
    expect(amounts[1]?.className).toContain('text-2xl');
  });

  it('chưa có giá thì không hiện khối giá', async () => {
    await render(theme());
    expect(host.querySelector('[aria-label="Giá theme"]')).toBeNull();
    expect(host.textContent).not.toContain('Giá hiện tại trên Haravan');
  });
});

describe('AboutThemeCard: xem trước giao diện theme', () => {
  it('chưa có ảnh nào thì hiện khung giữ chỗ, không có ảnh và không có tab', async () => {
    await render(theme());
    expect(host.querySelector('img')).toBeNull();
    expect(tabs()).toHaveLength(0);
    expect(placeholderCells()).toBe(4);
  });

  it('chuỗi rỗng được coi như chưa có ảnh', async () => {
    await render(theme({ desktop: '', mobile: '' }));
    expect(host.querySelector('img')).toBeNull();
    expect(placeholderCells()).toBe(4);
  });

  it('có cả hai ảnh: mặc định hiện máy tính, có tab Máy tính / Điện thoại', async () => {
    await render(theme({ desktop: DESKTOP_URL, mobile: MOBILE_URL }));
    expect(tabs().map((tab) => tab.textContent)).toEqual(['Máy tính', 'Điện thoại']);
    expect(tabs()[0]?.getAttribute('aria-selected')).toBe('true');
    expect(shownDevice()).toBe('desktop');
    expect(host.querySelector('img')?.getAttribute('src')).toBe(DESKTOP_URL);
  });

  it('bấm tab Điện thoại thì đổi sang khung điện thoại và ảnh mobile', async () => {
    await render(theme({ desktop: DESKTOP_URL, mobile: MOBILE_URL }));
    await act(async () => tabs()[1]?.click());
    expect(shownDevice()).toBe('mobile');
    expect(tabs()[1]?.getAttribute('aria-selected')).toBe('true');
    const image = host.querySelector('img');
    expect(image?.getAttribute('src')).toBe(MOBILE_URL);
    expect(image?.getAttribute('alt')).toBe('Giao diện FOX Fashion trên điện thoại');
  });

  it('chỉ có một ảnh thì hiện ảnh đó, không có tab', async () => {
    await render(theme({ mobile: MOBILE_URL }));
    expect(tabs()).toHaveLength(0);
    expect(shownDevice()).toBe('mobile');
    expect(host.querySelector('img')?.getAttribute('src')).toBe(MOBILE_URL);
  });

  it('ảnh nằm trong vùng cuộn được, dùng được bằng bàn phím, tải lười', async () => {
    await render(theme({ desktop: DESKTOP_URL }));
    const region = host.querySelector('[role="region"]');
    expect(region?.getAttribute('aria-label')).toBe('Giao diện FOX Fashion trên máy tính');
    expect(region?.getAttribute('tabindex')).toBe('0');
    expect(region?.className).toContain('overflow-y-auto');
    expect(region?.className).toContain('[scrollbar-width:none]');
    expect(region?.className).toContain('[&::-webkit-scrollbar]:hidden');
    expect(region?.querySelector('img')?.getAttribute('loading')).toBe('lazy');
    expect(host.textContent).toContain('Tự cuộn để xem toàn bộ giao diện · rê chuột hoặc chạm vào khung để dừng');
  });

  it('ảnh máy tính lỗi thì chuyển sang ảnh điện thoại, bỏ tab', async () => {
    await render(theme({ desktop: DESKTOP_URL, mobile: MOBILE_URL }));
    await failImage();
    expect(tabs()).toHaveLength(0);
    expect(shownDevice()).toBe('mobile');
    expect(host.querySelector('img')?.getAttribute('src')).toBe(MOBILE_URL);
  });

  it('mọi ảnh đều lỗi thì quay về khung giữ chỗ', async () => {
    await render(theme({ desktop: DESKTOP_URL }));
    await failImage();
    expect(host.querySelector('img')).toBeNull();
    expect(placeholderCells()).toBe(4);
  });
});
