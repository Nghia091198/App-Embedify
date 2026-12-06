// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AboutTab } from '@/client/components/AboutTab';
import { BrandMark } from '@/client/components/brand/BrandMark';
import { AppDrawer } from '@/client/components/layout/AppDrawer';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@/client/services/themeService', () => ({
  getThemeStatus: vi.fn(async () => ({ ok: true, data: { declaration: null, supported: true, error: null } })),
}));

const ROOT = process.cwd();
const FAVICON = readFileSync(resolve(ROOT, 'public/favicon.svg'), 'utf8');
const INDEX_HTML = readFileSync(resolve(ROOT, 'index.html'), 'utf8');

function pngSize(file: string): { width: number; height: number; colorType: number } {
  const bytes = readFileSync(resolve(ROOT, file));
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), colorType: bytes[25] ?? -1 };
}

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

describe('BrandMark (nguồn chung của biểu tượng)', () => {
  it('ô vàng accent, bốn ô vuông navy, hai ô mờ 70%', async () => {
    await act(async () => root.render(<BrandMark />));
    const tile = host.firstElementChild as HTMLElement;
    expect(tile.className).toContain('bg-accent');
    expect(tile.className).toContain('text-sidebar');
    expect(tile.className).toContain('size-8');
    expect(tile.className).toContain('rounded-xl');
    const squares = [...tile.querySelectorAll('rect')];
    expect(squares).toHaveLength(4);
    expect(squares.filter((square) => square.getAttribute('opacity') === '0.7')).toHaveLength(2);
  });

  it('đổi cỡ ô và cỡ hình được', async () => {
    await act(async () => root.render(<BrandMark tileClassName="size-20 rounded-2xl" glyphClassName="size-12" />));
    const tile = host.firstElementChild as HTMLElement;
    expect(tile.className).toContain('size-20');
    expect(tile.className).toContain('rounded-2xl');
    expect(tile.querySelector('svg')?.getAttribute('class')).toContain('size-12');
  });

  it('sidebar và trang Về Embedify dùng cùng một biểu tượng', async () => {
    await act(async () =>
      root.render(
        <MemoryRouter>
          <AppDrawer appName="Embedify" shopName="Shop" collapsed={false} plan={null} />
        </MemoryRouter>,
      ),
    );
    expect(host.querySelectorAll('svg rect')).toHaveLength(4);
    await act(async () =>
      root.render(
        <MemoryRouter>
          <AboutTab />
        </MemoryRouter>,
      ),
    );
    const hero = host.querySelector('section[aria-label="Giới thiệu Embedify"]');
    expect(hero?.querySelector('.bg-accent svg rect')).not.toBeNull();
    expect(hero?.querySelector('img')).toBeNull();
  });
});

describe('favicon và biểu tượng ứng dụng', () => {
  it('favicon.svg cùng kiểu với sidebar: ô vàng #F2C94C, bốn ô navy #1B2631, hai ô mờ', () => {
    expect(FAVICON).toContain('fill="#F2C94C"');
    expect(FAVICON.match(/fill="#1B2631"/g)).toHaveLength(4);
    expect(FAVICON.match(/opacity="0\.7"/g)).toHaveLength(2);
    expect(FAVICON.match(/<rect /g)).toHaveLength(5);
    expect(FAVICON.toLowerCase()).not.toContain('#1d9e75');
  });

  it('index.html trỏ tới đủ ba biểu tượng', () => {
    expect(INDEX_HTML).toContain('href="/favicon.svg"');
    expect(INDEX_HTML).toContain('href="/favicon-32.png"');
    expect(INDEX_HTML).toContain('href="/apple-touch-icon.png"');
    expect(INDEX_HTML).not.toMatch(/apple-touch-icon"[^>]*favicon\.svg/);
  });

  it('PNG đúng cỡ: favicon 32x32 có nền trong suốt, apple-touch 180x180 phủ kín (không bo góc)', () => {
    expect(pngSize('public/favicon-32.png')).toEqual({ width: 32, height: 32, colorType: 6 });
    expect(pngSize('public/apple-touch-icon.png')).toEqual({ width: 180, height: 180, colorType: 2 });
  });
});
