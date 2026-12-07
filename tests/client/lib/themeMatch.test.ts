import { describe, expect, it } from 'vitest';
import { isThemeInUse, themeKey } from '@/client/lib/themeMatch';
import { APP_LISTING_URL } from '@/client/content/links';
import { RECOMMENDED_THEMES } from '@/client/content/recommendedThemes';

describe('themeKey và isThemeInUse', () => {
  it('lấy từ đầu của tên theme', () => {
    expect(themeKey('FOX Fashion')).toBe('FOX');
    expect(themeKey('  Dawn  ')).toBe('Dawn');
    expect(themeKey('')).toBe('');
  });

  it('khớp đúng family, không phân biệt hoa thường', () => {
    const fox = { family: 'fox' };
    expect(isThemeInUse(fox, 'fox')).toBe(true);
    expect(isThemeInUse(fox, 'FOX')).toBe(true);
    expect(isThemeInUse(fox, ' Fox ')).toBe(true);
    expect(isThemeInUse(fox, 'Dawn')).toBe(false);
  });

  it('family chỉ chứa chữ fox thì không khớp', () => {
    const fox = { family: 'fox' };
    expect(isThemeInUse(fox, 'Foxy Shop')).toBe(false);
    expect(isThemeInUse(fox, 'fox-fashion')).toBe(false);
    expect(isThemeInUse(fox, 'my-fox')).toBe(false);
  });

  it('thiếu family khai báo hoặc family theme rỗng thì không khớp', () => {
    expect(isThemeInUse({ family: 'fox' }, null)).toBe(false);
    expect(isThemeInUse({ family: 'fox' }, undefined)).toBe(false);
    expect(isThemeInUse({ family: 'fox' }, '')).toBe(false);
    expect(isThemeInUse({ family: '' }, '')).toBe(false);
  });

  it('mọi theme khuyên dùng đều thuộc family fox', () => {
    for (const theme of RECOMMENDED_THEMES) expect(theme.family).toBe('fox');
  });
});
describe('hằng số', () => {
  it('link trang ứng dụng trên Haravan', () => {
    expect(APP_LISTING_URL).toBe('https://apps.haravan.com/embedify');
  });

  it('theme khuyên dùng đầy đủ thông tin', () => {
    expect(RECOMMENDED_THEMES.length).toBeGreaterThan(0);
    for (const theme of RECOMMENDED_THEMES) {
      expect(theme.name).not.toBe('');
      expect(theme.url).toMatch(/^https:\/\//);
      expect(theme.points.length).toBeGreaterThan(0);
    }
    expect(RECOMMENDED_THEMES.map((theme) => theme.name)).toEqual(['FOX Activewear', 'FOX Specialty']);
    expect(RECOMMENDED_THEMES[0]?.url).toBe('https://themes.haravan.com/products/fox-activewear-thoi-trang-the-thao');
  });
});
