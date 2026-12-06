import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { IconTone } from '@/client/components/ui/iconTones';

const CSS_PATH = path.resolve(__dirname, '../../../src/client/index.css');
const TEXT_MIN_RATIO = 4.5;
const ICON_MIN_RATIO = 3;
const BORDER_MIN_RATIO = 3;

const ColorMode = { Light: 'light', Dark: 'dark' } as const;
type ColorMode = (typeof ColorMode)[keyof typeof ColorMode];

type Palette = Record<string, readonly [number, number, number]>;

function readBlock(css: string, opener: RegExp): string {
  const start = css.search(opener);
  if (start < 0) throw new Error(`Không thấy khối CSS ${String(opener)}`);
  const open = css.indexOf('{', start);
  const close = css.indexOf('}', open);
  return css.slice(open + 1, close);
}

function parsePalette(block: string): Palette {
  const palette: Palette = {};
  for (const match of block.matchAll(/--md-([a-z0-9-]+):\s*(\d+)\s+(\d+)\s+(\d+);/g)) {
    palette[match[1]!] = [Number(match[2]), Number(match[3]), Number(match[4])];
  }
  return palette;
}

const css = readFileSync(CSS_PATH, 'utf8');
const PALETTES: Record<ColorMode, Palette> = {
  [ColorMode.Light]: parsePalette(readBlock(css, /:root\s*\{/)),
  [ColorMode.Dark]: parsePalette(readBlock(css, /html\[data-theme='dark'\]\s*\{/)),
};

function channel(value: number): number {
  const scaled = value / 255;
  return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
}

function luminance([r, g, b]: readonly [number, number, number]): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: readonly [number, number, number], b: readonly [number, number, number]): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

function ratio(mode: ColorMode, foreground: string, background: string): number {
  const palette = PALETTES[mode];
  const fg = palette[foreground];
  const bg = palette[background];
  if (!fg || !bg) throw new Error(`Thiếu token ${foreground} hoặc ${background} (${mode})`);
  return contrast(fg, bg);
}

const TEXT_PAIRS: readonly (readonly [string, string])[] = [
  ['on-surface', 'background'],
  ['on-surface', 'surface'],
  ['on-surface', 'hover'],
  ['on-surface', 'subtle'],
  ['on-surface-variant', 'background'],
  ['on-surface-variant', 'surface'],
  ['on-surface-variant', 'hover'],
  ['on-surface-variant', 'subtle'],
  ['on-primary', 'primary'],
  ['primary', 'surface'],
  ['primary', 'hover'],
  ['on-sidebar', 'sidebar'],
  ['sidebar-label', 'sidebar'],
  ['on-sidebar-active', 'sidebar-active'],
  ['on-sidebar', 'sidebar-active'],
  ['on-sidebar-active', 'sidebar'],
  ['accent', 'sidebar'],
  ['accent', 'sidebar-active'],
  ['sidebar-warning', 'sidebar'],
  ['sidebar-warning', 'sidebar-active'],
  ['sidebar-danger', 'sidebar'],
  ['sidebar-danger', 'sidebar-active'],
  ['sidebar', 'sidebar-warning'],
  ['sidebar', 'sidebar-danger'],
  ['on-danger', 'danger'],
  ['on-warning', 'warning'],
  ['danger', 'surface'],
  ['warning', 'surface'],
  ['on-paper', 'paper'],
  ['paper-link', 'paper'],
  ['on-surface', 'tone-blue-bg'],
  ['on-surface', 'tone-plum-bg'],
  ['on-surface', 'tone-teal-bg'],
  ['on-surface', 'tone-gold-bg'],
  ['on-surface', 'tone-amber-bg'],
  ['on-surface', 'tone-coral-bg'],
  ['on-surface', 'tone-green-bg'],
  ['tone-green-fg', 'tone-green-bg'],
  ['sidebar', 'accent'],
];

describe('tương phản chữ và nền (WCAG)', () => {
  for (const mode of Object.values(ColorMode)) {
    for (const [foreground, background] of TEXT_PAIRS) {
      it(`${mode}: ${foreground} trên ${background} ≥ ${TEXT_MIN_RATIO}:1`, () => {
        expect(ratio(mode, foreground, background)).toBeGreaterThanOrEqual(TEXT_MIN_RATIO);
      });
    }
  }
});

describe('tương phản icon trên ô nền icon', () => {
  for (const mode of Object.values(ColorMode)) {
    for (const tone of Object.values(IconTone)) {
      it(`${mode}: tông ${tone} ≥ ${ICON_MIN_RATIO}:1`, () => {
        expect(ratio(mode, `tone-${tone}-fg`, `tone-${tone}-bg`)).toBeGreaterThanOrEqual(ICON_MIN_RATIO);
      });
    }
  }
});

describe('viền ô nhập và icon phụ', () => {
  for (const mode of Object.values(ColorMode)) {
    it(`${mode}: outline trên surface ≥ ${BORDER_MIN_RATIO}:1`, () => {
      expect(ratio(mode, 'outline', 'surface')).toBeGreaterThanOrEqual(BORDER_MIN_RATIO);
    });
  }
});

describe('bảng token', () => {
  it('chế độ sáng đúng giá trị trong steering', () => {
    const light = PALETTES[ColorMode.Light];
    expect(light.background).toEqual([255, 255, 255]);
    expect(light.surface).toEqual([255, 255, 255]);
    expect(light.primary).toEqual([27, 38, 49]);
    expect(light.accent).toEqual([242, 201, 76]);
    expect(light.sidebar).toEqual([27, 38, 49]);
    expect(light['sidebar-active']).toEqual([43, 58, 74]);
    expect(light.hover).toEqual([245, 247, 250]);
    expect(light.subtle).toEqual([238, 242, 247]);
    expect(light['on-surface-variant']).toEqual([74, 85, 104]);
    expect(light.outline).toEqual([138, 148, 166]);
    expect(light['outline-variant']).toEqual([228, 232, 238]);
    expect(light.line).toEqual([238, 241, 245]);
  });

  it('sidebar khác ô shop và mục đang chọn trên sidebar, cả hai chế độ', () => {
    for (const mode of Object.values(ColorMode)) {
      expect(ratio(mode, 'sidebar', 'sidebar-active')).toBeGreaterThan(1.1);
    }
  });

  it('chế độ sáng và tối có cùng tập token', () => {
    expect(Object.keys(PALETTES[ColorMode.Dark]).sort()).toEqual(Object.keys(PALETTES[ColorMode.Light]).sort());
  });

  it('mỗi tông icon có đủ cặp nền và icon ở cả hai chế độ', () => {
    for (const mode of Object.values(ColorMode)) {
      for (const tone of Object.values(IconTone)) {
        expect(PALETTES[mode][`tone-${tone}-bg`]).toBeDefined();
        expect(PALETTES[mode][`tone-${tone}-fg`]).toBeDefined();
      }
    }
  });
});
