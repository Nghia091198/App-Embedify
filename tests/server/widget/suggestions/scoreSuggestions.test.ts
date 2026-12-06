import { describe, expect, it } from 'vitest';
import { RELATED_MIN_SCORE_RATIO } from '@/server/widget/suggestions/constants';
import { extractKeywords } from '@/server/widget/suggestions/keywords';
import { compareIds, suggestFromIndex } from '@/server/widget/suggestions/scoreSuggestions';
import { makeFillers, makeIndex, makeProduct } from './fixtures';

const NONE = new Set<string>();
const keywordsOf = (title: string, bodyHtml = '') => extractKeywords({ title, bodyHtml });
const idsOf = (items: { product: { id: string } }[]) => items.map((item) => item.product.id);
const suggest = ({
  products,
  keywords,
  excludeIds = NONE,
  limit = 12,
}: {
  products: ReturnType<typeof makeProduct>[];
  keywords: ReturnType<typeof keywordsOf>;
  excludeIds?: ReadonlySet<string>;
  limit?: number;
}) => suggestFromIndex({ index: makeIndex(products), keywords, excludeIds, limit });

describe('khớp tên sản phẩm', () => {
  const keywords = keywordsOf('Legging pilates');
  const filler = makeFillers(12);

  it('khớp theo tên, không phân biệt dấu và hoa thường', () => {
    const result = suggest({ products: [makeProduct('1', 'QUẦN LEGGING Pilates cao cấp'), makeProduct('2', 'Áo thun'), ...filler], keywords });
    expect(idsOf(result.items)).toEqual(['1']);
    expect(result.items[0]?.score).toBeGreaterThan(0);
  });

  it('khớp theo từ: "son" không khớp "Sonata"', () => {
    const son = keywordsOf('Son');
    const result = suggest({
      products: [makeProduct('1', 'Sonata Collection'), makeProduct('2', 'Son lì Velvet'), makeProduct('3', 'Thanh son nhung'), ...filler],
      keywords: son,
    });
    expect(idsOf(result.items).sort()).toEqual(['2', '3']);
  });

  it('bỏ dấu nhất quán: "dưỡng" khớp "Duong moi" và ngược lại', () => {
    const a = suggest({ products: [makeProduct('1', 'Duong moi ban dem'), ...filler], keywords: keywordsOf('dưỡng') });
    expect(idsOf(a.items)).toEqual(['1']);
    const b = suggest({ products: [makeProduct('2', 'Son dưỡng môi'), ...filler], keywords: keywordsOf('duong') });
    expect(idsOf(b.items)).toEqual(['2']);
  });

  it('matched là cụm gốc có dấu khi có cụm khớp, thay cho âm tiết lẻ; theo mức đóng góp', () => {
    const result = suggest({
      products: [makeProduct('1', 'Son dưỡng kem Night'), makeProduct('2', 'Son dưỡng môi'), ...filler],
      keywords: keywordsOf('dưỡng kem son', 'kem kem'),
    });
    const first = result.items.find((item) => item.product.id === '1');
    expect(first?.matched).toEqual(['dưỡng kem', 'kem', 'son']);
    expect(first?.matched).not.toContain('dưỡng');
    expect(suggest({ products: [makeProduct('2', 'Áo'), ...filler], keywords: keywordsOf('dưỡng') }).items.every((item) => item.matched.length === 0)).toBe(true);
  });
});

describe('compareIds', () => {
  it('so sánh theo số: ngắn trước, cùng độ dài thì theo chữ', () => {
    expect(compareIds('9', '10')).toBeLessThan(0);
    expect(compareIds('100', '99')).toBeGreaterThan(0);
    expect(compareIds('12', '12')).toBe(0);
    expect(compareIds('12', '13')).toBeLessThan(0);
  });
});

describe('suggestFromIndex', () => {
  const keywords = keywordsOf('Legging pilates');
  const catalog = [
    makeProduct('1', 'Áo thun'),
    makeProduct('2', 'Legging pilates cao cấp'),
    makeProduct('3', 'Quần legging', { updatedAt: '2026-03-01T00:00:00.000Z' }),
    makeProduct('4', 'Quần legging đen', { updatedAt: '2026-02-01T00:00:00.000Z' }),
    makeProduct('5', 'Mũ lưỡi trai'),
    ...makeFillers(12),
  ];

  it('có sản phẩm liên quan thì basis related, chỉ trả sản phẩm có điểm, không trộn với mới cập nhật', () => {
    const result = suggest({ products: catalog, keywords });
    expect(result.basis).toBe('related');
    expect(idsOf(result.items)).toEqual(['2', '3', '4']);
    expect(result.items.every((item) => item.score > 0)).toBe(true);
  });

  it('không có sản phẩm liên quan thì basis recent, mới cập nhật trước, điểm 0', () => {
    const result = suggest({
      products: [
        makeProduct('1', 'Áo', { updatedAt: '2026-01-01T00:00:00.000Z' }),
        makeProduct('2', 'Mũ', { updatedAt: '2026-05-01T00:00:00.000Z' }),
        makeProduct('3', 'Giày', { updatedAt: '2026-03-01T00:00:00.000Z' }),
      ],
      keywords,
    });
    expect(result.basis).toBe('recent');
    expect(idsOf(result.items)).toEqual(['2', '3', '1']);
    expect(result.items.every((item) => item.score === 0 && item.matched.length === 0)).toBe(true);
  });

  it('không có từ khoá thì basis recent', () => {
    expect(suggest({ products: catalog, keywords: [], limit: 3 }).basis).toBe('recent');
  });

  it('chỉ khớp âm tiết phổ biến (IDF thấp) và không có cụm nào thì basis recent', () => {
    const products = [
      makeProduct('1', 'Legging gym', { updatedAt: '2026-01-01T00:00:00.000Z' }),
      makeProduct('2', 'Legging yoga', { updatedAt: '2026-05-01T00:00:00.000Z' }),
      makeProduct('3', 'Legging chạy', { updatedAt: '2026-03-01T00:00:00.000Z' }),
      makeProduct('4', 'Áo thun', { updatedAt: '2026-02-01T00:00:00.000Z' }),
    ];
    const result = suggest({ products, keywords: keywordsOf('Legging') });
    expect(result.basis).toBe('recent');
    expect(idsOf(result.items)).toEqual(['2', '3', '4', '1']);
    expect(result.items.every((item) => item.score === 0)).toBe(true);
  });

  it('âm tiết hiếm (IDF đủ cao) vẫn đủ điều kiện related dù không có cụm', () => {
    const products = [makeProduct('1', 'Legging gym'), makeProduct('2', 'Áo thun'), ...makeFillers(30)];
    const result = suggest({ products, keywords: keywordsOf('Legging') });
    expect(result.basis).toBe('related');
    expect(idsOf(result.items)).toEqual(['1']);
  });

  it('một cụm khớp là đủ điều kiện related dù các âm tiết của nó đều phổ biến', () => {
    const products = [
      makeProduct('1', 'Son lì'),
      makeProduct('2', 'Son kem'),
      makeProduct('3', 'Lì xì'),
      makeProduct('4', 'Son dưỡng'),
      makeProduct('5', 'Lì lợm'),
    ];
    const result = suggest({ products, keywords: keywordsOf('Son lì') });
    expect(result.basis).toBe('related');
    expect(result.items[0]?.product.id).toBe('1');
    expect(result.items[0]?.matched).toEqual(['son lì']);
  });

  it('bỏ sản phẩm có điểm dưới ngưỡng tương đối so với điểm cao nhất', () => {
    const products = [
      makeProduct('1', 'Kem chống nắng Anessa cho da dầu'),
      makeProduct('2', 'Kem chống nắng Sunsilk cho da dầu'),
      makeProduct('3', 'Son kem Silk'),
      makeProduct('4', 'Kem nền Cushion'),
      makeProduct('5', 'Kem lót Primer'),
      makeProduct('6', 'Kem dưỡng Aqua'),
      makeProduct('7', 'Kem body Soft'),
      makeProduct('8', 'Kem tay Hand'),
      ...makeFillers(20),
    ];
    const result = suggest({ products, keywords: keywordsOf('Kem chống nắng cho da dầu') });
    expect(RELATED_MIN_SCORE_RATIO).toBe(0.2);
    expect(idsOf(result.items)).toEqual(['1', '2']);
    const top = result.items[0]!.score;
    expect(result.items.every((item) => item.score >= top * RELATED_MIN_SCORE_RATIO)).toBe(true);
  });

  it('không gợi ý chính sản phẩm đang soạn và sản phẩm đã có trong block', () => {
    const result = suggest({ products: catalog, keywords, excludeIds: new Set(['2', '3']) });
    expect(idsOf(result.items)).toEqual(['4']);
    const recent = suggest({ products: catalog, keywords: [], excludeIds: new Set(['1', '2', '3', '4', ...makeFillers(12).map((p) => p.id)]) });
    expect(idsOf(recent.items)).toEqual(['5']);
  });

  it('không bao giờ có sản phẩm hết hàng hoặc ẩn, kể cả khi thiếu kết quả', () => {
    const products = [
      makeProduct('1', 'Legging pilates', { available: false }),
      makeProduct('2', 'Legging pilates', { published: false }),
      makeProduct('3', 'Legging gym'),
      ...makeFillers(12),
    ];
    const related = suggest({ products, keywords });
    expect(idsOf(related.items)).toEqual(['3']);
    const none = suggest({
      products: [makeProduct('1', 'Áo', { available: false }), makeProduct('2', 'Mũ', { published: false })],
      keywords,
    });
    expect(none).toEqual({ items: [], basis: 'recent' });
  });

  it('điểm bằng nhau: mới cập nhật trước rồi tới id; cùng dữ liệu luôn cùng thứ tự', () => {
    const tied = [
      makeProduct('20', 'Legging a', { updatedAt: '2026-01-01T00:00:00.000Z' }),
      makeProduct('3', 'Legging b', { updatedAt: '2026-01-01T00:00:00.000Z' }),
      makeProduct('100', 'Legging c', { updatedAt: '2026-06-01T00:00:00.000Z' }),
      makeProduct('7', 'Legging d', { updatedAt: '' }),
    ];
    const expected = ['100', '3', '20', '7'];
    const permutations = [[0, 1, 2, 3], [3, 2, 1, 0], [2, 0, 3, 1], [1, 3, 0, 2]];
    for (const order of permutations) {
      const products = [...order.map((i) => tied[i]!), ...makeFillers(20)];
      const result = suggest({ products, keywords: keywordsOf('legging') });
      expect(result.basis).toBe('related');
      expect(idsOf(result.items)).toEqual(expected);
    }
  });

  it('điểm cao hơn luôn đứng trước dù cũ hơn', () => {
    const result = suggest({
      products: [
        makeProduct('1', 'Legging', { updatedAt: '2026-12-01T00:00:00.000Z' }),
        makeProduct('2', 'Legging pilates', { updatedAt: '2020-01-01T00:00:00.000Z' }),
        ...makeFillers(12),
      ],
      keywords,
    });
    expect(idsOf(result.items)).toEqual(['2', '1']);
  });

  it('giới hạn số lượng, limit 0 thì rỗng', () => {
    const products = Array.from({ length: 20 }, (_, i) => makeProduct(String(i + 1), `Legging ${String.fromCharCode(97 + i)}${String.fromCharCode(97 + i)}`));
    expect(suggest({ products, keywords }).items).toHaveLength(12);
    expect(suggest({ products, keywords, limit: 0 }).items).toEqual([]);
  });

  it('matched trả về cụm đã khớp cho từng sản phẩm', () => {
    const result = suggest({ products: catalog, keywords });
    expect(result.items[0]?.matched).toEqual(['legging pilates']);
    expect(result.items[1]?.matched).toEqual(['legging']);
  });

  it('sản phẩm thứ 3 trở đi của cùng dòng bị đẩy xuống cuối, kể cả khi basis recent, không bị xoá', () => {
    const line = ['01', '02', '03', '04'].map((n, i) => makeProduct(`${i + 1}`, `Son lì Velvet ${n}`, { updatedAt: `2026-0${i + 1}-01T00:00:00.000Z` }));
    const other = makeProduct('9', 'Mũ lưỡi trai', { updatedAt: '2025-01-01T00:00:00.000Z' });
    const recent = suggest({ products: [...line, other], keywords: [] });
    expect(recent.basis).toBe('recent');
    expect(idsOf(recent.items)).toEqual(['4', '3', '9', '2', '1']);
  });

  it('related: dòng nhiều biến thể chỉ chiếm 2 chỗ đầu, phần còn lại xếp sau các sản phẩm khác', () => {
    const line = Array.from({ length: 20 }, (_, i) => makeProduct(`l${i}`, `Legging ${String(i + 1).padStart(2, '0')}`));
    const others = [makeProduct('a', 'Quần legging đen'), makeProduct('b', 'Quần legging gym')];
    const result = suggest({ products: [...line, ...others, ...makeFillers(60)], keywords: keywordsOf('Legging') });
    expect(result.basis).toBe('related');
    const titles = result.items.map((item) => item.product.title);
    expect(titles.slice(0, 2).every((title) => title.startsWith('Legging 0'))).toBe(true);
    expect(titles.slice(0, 4).filter((title) => /^Legging \d\d$/.test(title))).toHaveLength(2);
    expect(titles).toHaveLength(12);
  });

  it('số kết quả không bao giờ ít hơn số sản phẩm vượt ngưỡng (tối đa giới hạn)', () => {
    const line = Array.from({ length: 5 }, (_, i) => makeProduct(`l${i}`, `Legging 0${i + 1}`));
    const products = [...line, ...makeFillers(30)];
    expect(suggest({ products, keywords: keywordsOf('Legging') }).items).toHaveLength(5);
    expect(suggest({ products, keywords: keywordsOf('Legging'), limit: 3 }).items).toHaveLength(3);
    expect(suggest({ products: line, keywords: [] }).items).toHaveLength(5);
  });
});
