import { describe, expect, it } from 'vitest';
import {
  containsSubphrase,
  countPhrase,
  findPhraseMatches,
  inverseDocumentFrequency,
  rankProducts,
  saturate,
  selectLookupKeywords,
  weightedTermFrequency,
} from '@/server/widget/suggestions/bm25';
import { buildCatalogStats } from '@/server/widget/suggestions/catalogStats';
import { KEYWORD_LOOKUP_LIMIT } from '@/server/widget/suggestions/constants';
import { extractKeywords } from '@/server/widget/suggestions/keywords';
import { makeFillers, makeProduct } from './fixtures';

const toMap = (products: ReturnType<typeof makeProduct>[]) => new Map(products.map((product) => [product.id, product]));
const ALL = () => true;

describe('inverseDocumentFrequency', () => {
  it('từ hiếm có IDF cao hơn từ phổ biến và luôn dương', () => {
    const rare = inverseDocumentFrequency({ productCount: 30, documentFrequency: 1 });
    const common = inverseDocumentFrequency({ productCount: 30, documentFrequency: 12 });
    const everywhere = inverseDocumentFrequency({ productCount: 30, documentFrequency: 30 });
    expect(rare).toBeGreaterThan(common);
    expect(common).toBeGreaterThan(everywhere);
    expect(everywhere).toBeGreaterThan(0);
    expect(common).toBeCloseTo(Math.log(1 + (18 + 0.5) / (12 + 0.5)), 10);
  });

  it('df lớn hơn tổng số sản phẩm vẫn không âm', () => {
    expect(inverseDocumentFrequency({ productCount: 1, documentFrequency: 5 })).toBeGreaterThan(0);
  });
});

describe('saturate', () => {
  it('tăng dần nhưng bão hoà, không vượt K1 + 1', () => {
    expect(saturate(0)).toBe(0);
    expect(saturate(1)).toBeCloseTo(1, 10);
    expect(saturate(2)).toBeGreaterThan(saturate(1));
    expect(saturate(1000)).toBeLessThan(2.2);
  });
});

describe('countPhrase', () => {
  it('đếm cụm liền nhau trong từng đoạn, không vượt qua ranh giới đoạn', () => {
    expect(countPhrase([['son', 'li', 'son', 'li']], ['son', 'li'])).toBe(2);
    expect(countPhrase([['son'], ['li']], ['son', 'li'])).toBe(0);
    expect(countPhrase([['son', 'kem', 'li']], ['son', 'li'])).toBe(0);
    expect(countPhrase([], ['son'])).toBe(0);
  });
});

describe('containsSubphrase', () => {
  it('khớp theo âm tiết trọn vẹn', () => {
    expect(containsSubphrase('kem chong nang', 'chong nang')).toBe(true);
    expect(containsSubphrase('kem chong nang', 'kem')).toBe(true);
    expect(containsSubphrase('kem chong nang', 'chong na')).toBe(false);
    expect(containsSubphrase('kem chong nang', 'nang kem')).toBe(false);
  });
});

describe('findPhraseMatches', () => {
  const products = [
    makeProduct('1', 'Son lì Velvet'),
    makeProduct('2', 'Son kem lì'),
    makeProduct('3', 'Lì xì son'),
    makeProduct('4', 'Áo thun', { tags: ['son lì'] }),
    makeProduct('5', 'Kem nền', { vendor: 'Son Lì' }),
  ];
  const map = toMap(products);
  const stats = buildCatalogStats(products);

  it('df của cụm tính trên toàn catalog: chỉ sản phẩm có đủ âm tiết và đứng liền nhau đúng thứ tự', () => {
    const matches = findPhraseMatches({ phrase: ['son', 'li'], stats, products: map });
    expect([...matches.keys()].sort()).toEqual(['1', '4', '5']);
    expect(matches.get('1')).toEqual({ title: 1, typeTag: 0, vendor: 0 });
    expect(matches.get('4')).toEqual({ title: 0, typeTag: 1, vendor: 0 });
    expect(matches.get('5')).toEqual({ title: 0, typeTag: 0, vendor: 1 });
  });

  it('có âm tiết không có trong catalog thì không khớp gì', () => {
    expect(findPhraseMatches({ phrase: ['son', 'xyz'], stats, products: map }).size).toBe(0);
  });

  it('âm tiết đơn: mọi sản phẩm chứa âm tiết đó, kể cả ở tag và thương hiệu', () => {
    expect([...findPhraseMatches({ phrase: ['son'], stats, products: map }).keys()].sort()).toEqual(['1', '2', '3', '4', '5']);
  });

  it('không phụ thuộc thứ tự sản phẩm trong catalog', () => {
    const reversed = toMap([...products].reverse());
    const a = findPhraseMatches({ phrase: ['son', 'li'], stats, products: map });
    const b = findPhraseMatches({ phrase: ['son', 'li'], stats: buildCatalogStats([...products].reverse()), products: reversed });
    expect([...a.keys()].sort()).toEqual([...b.keys()].sort());
  });
});

describe('weightedTermFrequency (BM25F)', () => {
  const products = [
    makeProduct('1', 'Son lì', { productType: 'Son', tags: ['son'], vendor: 'Son' }),
    makeProduct('2', 'Son lì'),
    makeProduct('3', 'Áo thun'),
  ];
  const stats = buildCatalogStats(products);

  it('cộng tf có trọng số các trường trước khi bão hoà: tên nặng hơn loại/tag, loại/tag nặng hơn thương hiệu', () => {
    const [first] = products;
    const title = weightedTermFrequency({ product: first!, counts: { title: 1, typeTag: 0, vendor: 0 }, stats });
    const typeTag = weightedTermFrequency({ product: first!, counts: { title: 0, typeTag: 1, vendor: 0 }, stats });
    const vendor = weightedTermFrequency({ product: first!, counts: { title: 0, typeTag: 0, vendor: 1 }, stats });
    expect(title).toBeGreaterThan(typeTag);
    expect(typeTag).toBeGreaterThan(vendor);
    const all = weightedTermFrequency({ product: first!, counts: { title: 1, typeTag: 1, vendor: 1 }, stats });
    expect(all).toBeCloseTo(title + typeTag + vendor, 10);
  });

  it('tên ngắn hơn trung bình được cộng nhiều hơn tên dài', () => {
    const short = makeProduct('a', 'Son');
    const long = makeProduct('b', 'Son lì nhung mềm mịn lâu trôi');
    const lengthStats = buildCatalogStats([short, long]);
    const counts = { title: 1, typeTag: 0, vendor: 0 };
    expect(weightedTermFrequency({ product: short, counts, stats: lengthStats })).toBeGreaterThan(
      weightedTermFrequency({ product: long, counts, stats: lengthStats }),
    );
  });
});

describe('selectLookupKeywords', () => {
  it('chỉ giữ từ khoá có trong catalog, xếp theo trọng số x IDF, giới hạn số lượng', () => {
    const catalog = [makeProduct('1', 'Son lì'), makeProduct('2', 'Son kem'), makeProduct('3', 'Áo thun')];
    const stats = buildCatalogStats(catalog);
    const keywords = extractKeywords({ title: 'Son lì kem xyz', bodyHtml: '' });
    const selected = selectLookupKeywords({ keywords, stats, products: toMap(catalog) });
    expect(selected.map((entry) => entry.keyword.key)).not.toContain('xyz');
    expect(selected.map((entry) => entry.keyword.key)).toContain('son li');
    const priorities = selected.map((entry) => entry.keyword.weight * entry.idf);
    expect([...priorities].sort((a, b) => b - a)).toEqual(priorities);
    expect(selectLookupKeywords({ keywords, stats, products: toMap(catalog), limit: 2 })).toHaveLength(2);
  });

  it('tối đa KEYWORD_LOOKUP_LIMIT từ khoá mỗi lần tra, giữ những từ có A x IDF cao nhất', () => {
    const words = Array.from({ length: 40 }, (_, i) => `tu${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}x`);
    const catalog = words.map((word, i) => makeProduct(String(i + 1), `Mẫu ${word}`));
    const stats = buildCatalogStats(catalog);
    const keywords = extractKeywords({ title: words.join(', '), bodyHtml: '' });
    const selected = selectLookupKeywords({ keywords, stats, products: toMap(catalog) });
    expect(KEYWORD_LOOKUP_LIMIT).toBe(15);
    expect(selected).toHaveLength(KEYWORD_LOOKUP_LIMIT);
  });

  it('cùng dữ liệu cho cùng thứ tự', () => {
    const catalog = [makeProduct('1', 'Son lì'), makeProduct('2', 'Lì xì')];
    const stats = buildCatalogStats(catalog);
    const keywords = extractKeywords({ title: 'Son lì xì', bodyHtml: '' });
    const run = () => selectLookupKeywords({ keywords, stats, products: toMap(catalog) }).map((entry) => entry.keyword.key);
    expect(run()).toEqual(run());
  });
});

describe('rankProducts', () => {
  const rank = (catalog: ReturnType<typeof makeProduct>[], title: string, bodyHtml = '') =>
    rankProducts({
      keywords: extractKeywords({ title, bodyHtml }),
      stats: buildCatalogStats(catalog),
      products: toMap(catalog),
      isCandidate: ALL,
    });
  const idsByScore = (ranked: ReturnType<typeof rank>) => [...ranked].sort((a, b) => b.score - a.score || (a.product.id < b.product.id ? -1 : 1)).map((entry) => entry.product.id);

  it('sản phẩm khớp cụm trong tên đứng trên sản phẩm chỉ khớp âm tiết lẻ', () => {
    const catalog = [makeProduct('1', 'Son kem Silk'), makeProduct('2', 'Son lì Velvet'), ...makeFillers(10)];
    const ranked = rank(catalog, 'Son lì');
    expect(idsByScore(ranked)).toEqual(['2', '1']);
    expect(ranked.find((entry) => entry.product.id === '2')?.matched).toEqual(['son lì']);
    expect(ranked.find((entry) => entry.product.id === '1')?.matched).toEqual(['son']);
  });

  it('âm tiết lẻ nằm trong cụm đã khớp không bị cộng lần hai', () => {
    const catalog = [makeProduct('1', 'Son lì Velvet'), makeProduct('2', 'Son kem'), makeProduct('3', 'Lì xì'), ...makeFillers(10)];
    const ranked = rank(catalog, 'Son lì');
    expect(ranked.find((entry) => entry.product.id === '1')?.matched).toEqual(['son lì']);
  });

  it('sản phẩm lặp một từ ở tên + tag + loại không vượt sản phẩm khớp cụm trong tên', () => {
    const catalog = [
      makeProduct('1', 'Son kem Silk', { productType: 'Son', tags: ['son', 'son kem'], vendor: 'Son' }),
      makeProduct('2', 'Son lì Velvet'),
      makeProduct('3', 'Son bóng'),
      makeProduct('4', 'Son dưỡng'),
      ...makeFillers(20),
    ];
    const ranked = rank(catalog, 'Son lì');
    const repeated = ranked.find((entry) => entry.product.id === '1')!;
    const phrase = ranked.find((entry) => entry.product.id === '2')!;
    expect(phrase.score).toBeGreaterThan(repeated.score);
  });

  it('lặp từ ở nhiều trường chỉ tăng điểm tới mức bão hoà, không cộng thẳng từng trường', () => {
    const catalog = [
      makeProduct('1', 'Son kem', { productType: 'Son', tags: ['son'], vendor: 'Son' }),
      makeProduct('2', 'Son kem'),
      ...makeFillers(10),
    ];
    const ranked = rank(catalog, 'Son');
    const many = ranked.find((entry) => entry.product.id === '1')!.score;
    const one = ranked.find((entry) => entry.product.id === '2')!.score;
    expect(many).toBeGreaterThan(one);
    expect(many).toBeLessThan(one * 2.2);
  });

  it('trường tên nặng hơn tag, tag nặng hơn thương hiệu', () => {
    const catalog = [
      makeProduct('t', 'Son', { productType: 'Khác', vendor: 'Khác' }),
      makeProduct('g', 'Khác', { productType: 'Khác', tags: ['son'], vendor: 'Khác' }),
      makeProduct('v', 'Khác', { productType: 'Khác', vendor: 'Son' }),
      ...makeFillers(10),
    ];
    const byId = new Map(rank(catalog, 'Son').map((entry) => [entry.product.id, entry.score]));
    expect(byId.get('t')!).toBeGreaterThan(byId.get('g')!);
    expect(byId.get('g')!).toBeGreaterThan(byId.get('v')!);
  });

  it('từ khoá từ tiêu đề bài nặng hơn từ khoá chỉ có ở thân bài', () => {
    const catalog = [makeProduct('1', 'Kem nền'), makeProduct('2', 'Phấn phủ'), ...makeFillers(10)];
    const byId = new Map(rank(catalog, 'Kem nền', '<p>phấn phủ</p>').map((entry) => [entry.product.id, entry.score]));
    expect(byId.get('1')!).toBeGreaterThan(byId.get('2')!);
  });

  it('chỉ chấm sản phẩm thoả điều kiện ứng viên, nhưng IDF vẫn tính trên toàn catalog', () => {
    const catalog = [makeProduct('1', 'Son lì', { available: false }), makeProduct('2', 'Son lì'), ...makeFillers(10)];
    const all = rank(catalog, 'Son lì');
    const onlyAvailable = rankProducts({
      keywords: extractKeywords({ title: 'Son lì', bodyHtml: '' }),
      stats: buildCatalogStats(catalog),
      products: toMap(catalog),
      isCandidate: (product) => product.available,
    });
    expect(onlyAvailable.map((entry) => entry.product.id)).toEqual(['2']);
    expect(onlyAvailable[0]?.score).toBe(all.find((entry) => entry.product.id === '2')?.score);
  });

  it('điều kiện related: có cụm khớp hoặc âm tiết khớp có IDF đủ cao', () => {
    const catalog = [
      makeProduct('1', 'Son lì Velvet'),
      makeProduct('2', 'Legging gym'),
      makeProduct('3', 'Legging yoga'),
      makeProduct('4', 'Legging chạy bộ'),
      ...makeFillers(3),
    ];
    const phrase = rank(catalog, 'Son lì').find((entry) => entry.product.id === '1');
    expect(phrase?.qualifiesAsRelated).toBe(true);
    const common = rank(catalog, 'Legging').find((entry) => entry.product.id === '2');
    expect(common?.qualifiesAsRelated).toBe(false);
    const rare = rank([...catalog, ...makeFillers(30, 'g')], 'Legging').find((entry) => entry.product.id === '2');
    expect(rare?.qualifiesAsRelated).toBe(true);
  });

  it('cùng dữ liệu, khác thứ tự sản phẩm: cùng điểm', () => {
    const catalog = [makeProduct('1', 'Son lì Velvet'), makeProduct('2', 'Son kem'), makeProduct('3', 'Kem lì'), ...makeFillers(5)];
    const forward = rank(catalog, 'Son lì kem');
    const backward = rank([...catalog].reverse(), 'Son lì kem');
    const asMap = (list: typeof forward) => new Map(list.map((entry) => [entry.product.id, entry.score]));
    expect(asMap(backward)).toEqual(asMap(forward));
  });
});
