import { describe, expect, it } from 'vitest';
import { lineKeyOf } from '@/server/widget/suggestions/diversity';
import { extractKeywords } from '@/server/widget/suggestions/keywords';
import { suggestFromIndex } from '@/server/widget/suggestions/scoreSuggestions';
import { SUGGESTION_DISPLAY_LIMIT } from '@/shared/constants/suggestions';
import {
  ARTICLE_AO_KHOAC,
  ARTICLE_AO_THUN,
  ARTICLE_KEM_CHONG_NANG,
  ARTICLE_SON_LI,
  makeCatalog,
} from './catalogFixture';
import { makeFillers, makeIndex, makeProduct } from './fixtures';

const NONE = new Set<string>();

function suggestFor(article: { title: string; bodyHtml: string }, products = makeCatalog()) {
  return suggestFromIndex({ index: makeIndex(products), keywords: extractKeywords(article), excludeIds: NONE, limit: 12 });
}

const titlesOf = (result: ReturnType<typeof suggestFor>) => result.items.map((item) => item.product.title);
const top = (result: ReturnType<typeof suggestFor>) => result.items.slice(0, SUGGESTION_DISPLAY_LIMIT);

describe('gợi ý trên catalog mỹ phẩm và thời trang', () => {
  it('"Son lì cho mùa hanh khô": top có son lì, không có "Son kem" nằm trên son lì', () => {
    const result = suggestFor(ARTICLE_SON_LI);
    const titles = titlesOf(result);
    expect(result.basis).toBe('related');
    expect(titles.slice(0, 3).every((title) => title.startsWith('Son lì'))).toBe(true);
    const lastTopSonLi = Math.max(...titles.slice(0, 3).map((title, index) => (title.startsWith('Son lì') ? index : -1)));
    const firstSonKem = titles.findIndex((title) => title.startsWith('Son kem'));
    expect(lastTopSonLi).toBe(2);
    if (firstSonKem !== -1) expect(firstSonKem).toBeGreaterThan(lastTopSonLi);
    expect(result.items[0]?.matched).toContain('son lì');
  });

  it('"Kem chống nắng cho da dầu": không gợi ý "Son kem"', () => {
    const result = suggestFor(ARTICLE_KEM_CHONG_NANG);
    expect(result.basis).toBe('related');
    expect(titlesOf(result).some((title) => title.startsWith('Son kem'))).toBe(false);
    expect(titlesOf(result)[0]).toMatch(/^Kem chống nắng/);
    expect(result.items[0]?.matched).toContain('kem chống nắng');
  });

  it('"áo khoác": khớp "Áo khoác gió", không khớp "Bao tay"', () => {
    const result = suggestFor(ARTICLE_AO_KHOAC);
    const titles = titlesOf(result);
    expect(titles).toEqual(expect.arrayContaining(['Áo khoác gió Urban nam', 'Áo khoác gió Light nữ']));
    expect(titles).not.toContain('Bao tay len');
    expect(titles.slice(0, 3).every((title) => title.startsWith('Áo khoác'))).toBe(true);
  });

  it('"chọn", "cách" không bao giờ là từ khoá', () => {
    for (const article of [ARTICLE_SON_LI, ARTICLE_KEM_CHONG_NANG, ARTICLE_AO_THUN]) {
      const keys = extractKeywords(article).flatMap((keyword) => keyword.key.split(' '));
      expect(keys).not.toContain('chon');
      expect(keys).not.toContain('cach');
    }
  });

  it('không quá 2 sản phẩm cùng dòng ở đầu danh sách: "Son lì Velvet 01/02/03" chỉ chiếm 2 chỗ trong top 6', () => {
    for (const article of [ARTICLE_SON_LI, ARTICLE_KEM_CHONG_NANG, ARTICLE_AO_THUN, ARTICLE_AO_KHOAC]) {
      const perLine = new Map<string, number>();
      for (const item of top(suggestFor(article))) {
        const key = lineKeyOf(item.product);
        perLine.set(key, (perLine.get(key) ?? 0) + 1);
      }
      expect(Math.max(0, ...perLine.values())).toBeLessThanOrEqual(2);
    }
    const velvet = top(suggestFor(ARTICLE_SON_LI)).filter((item) => item.product.title.startsWith('Son lì Velvet'));
    expect(velvet).toHaveLength(2);
    expect(titlesOf(suggestFor(ARTICLE_SON_LI))).toContain('Son lì Velvet 01');
  });

  it('bài áo thun ra đủ cả áo cổ tròn lẫn cổ tim', () => {
    const titles = titlesOf(suggestFor(ARTICLE_AO_THUN));
    expect(titles.slice(0, 2).every((title) => title.startsWith('Áo thun nam cổ tròn'))).toBe(true);
    expect(titles).toEqual(
      expect.arrayContaining([
        'Áo thun nam cổ tròn Basic',
        'Áo thun nam cổ tròn Premium',
        'Áo thun nam cổ tim Basic',
        'Áo thun nam cổ tim Premium',
      ]),
    );
    expect(top(suggestFor(ARTICLE_AO_THUN))).toHaveLength(Math.min(SUGGESTION_DISPLAY_LIMIT, titles.length));
  });

  it('bài kem chống nắng có đủ 3 kem chống nắng', () => {
    const sunscreens = titlesOf(suggestFor(ARTICLE_KEM_CHONG_NANG)).filter((title) => title.startsWith('Kem chống nắng'));
    expect(sunscreens).toHaveLength(3);
  });

  it('catalog "Legging 01…20" vẫn chỉ có tối đa 2 ở đầu danh sách', () => {
    const legging = Array.from({ length: 20 }, (_, i) => makeProduct(`l${i}`, `Legging ${String(i + 1).padStart(2, '0')}`, { updatedAt: `2026-04-${String(i + 1).padStart(2, '0')}T00:00:00.000Z` }));
    const others = ['Quần legging đen', 'Quần legging yoga', 'Quần legging chạy bộ'].map((title, i) => makeProduct(`q${i}`, title));
    const products = [...legging, ...others, ...makeCatalog(), ...makeFillers(40)];
    const result = suggestFor({ title: 'Legging', bodyHtml: '' }, products);
    const titles = result.items.map((item) => item.product.title);
    expect(result.basis).toBe('related');
    expect(titles.slice(0, 5).filter((title) => /^Legging \d\d$/.test(title))).toHaveLength(2);
    expect(titles.filter((title) => /^Legging \d\d$/.test(title)).length).toBeGreaterThan(2);
    expect(titles).toHaveLength(12);
  });

  it('cùng dữ liệu cho cùng kết quả, kể cả khi thứ tự sản phẩm trong catalog khác nhau', () => {
    const catalog = makeCatalog();
    const shuffled = [...catalog].reverse();
    const rotated = [...catalog.slice(7), ...catalog.slice(0, 7)];
    for (const article of [ARTICLE_SON_LI, ARTICLE_KEM_CHONG_NANG, ARTICLE_AO_THUN, ARTICLE_AO_KHOAC]) {
      const expected = suggestFor(article, catalog);
      expect(suggestFor(article, catalog)).toEqual(expected);
      expect(suggestFor(article, shuffled)).toEqual(expected);
      expect(suggestFor(article, rotated)).toEqual(expected);
    }
  });
});
