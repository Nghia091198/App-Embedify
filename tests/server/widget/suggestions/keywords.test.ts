import { describe, expect, it } from 'vitest';
import { KEYWORD_CANDIDATE_LIMIT } from '@/server/widget/suggestions/constants';
import { extractKeywords, normalizeVietnamese, tokenizeNormalized } from '@/server/widget/suggestions/keywords';

const keysOf = (title: string, bodyHtml = '') => extractKeywords({ title, bodyHtml }).map((keyword) => keyword.key);

describe('normalizeVietnamese', () => {
  it('bỏ dấu và đổi đ thành d', () => {
    expect(normalizeVietnamese('Đồ Tập Pilates')).toBe('do tap pilates');
  });
});

describe('tokenizeNormalized', () => {
  it('tách theo từ, bỏ dấu, bỏ ký tự phân cách', () => {
    expect(tokenizeNormalized('Son dưỡng-môi (Velvet 01)!')).toEqual(['son', 'duong', 'moi', 'velvet', '01']);
  });

  it('rỗng thì rỗng', () => {
    expect(tokenizeNormalized('')).toEqual([]);
    expect(tokenizeNormalized('  ---  ')).toEqual([]);
  });
});

describe('extractKeywords', () => {
  it('rỗng thì rỗng', () => {
    expect(extractKeywords({ title: '', bodyHtml: '' })).toEqual([]);
  });

  it('bỏ từ dừng, từ quá ngắn và số', () => {
    const keys = keysOf('Một bộ đồ của 2024 và cho tập');
    expect(keys).toEqual(expect.arrayContaining(['tap']));
    expect(keys).not.toContain('mot');
    expect(keys).not.toContain('cua');
    expect(keys).not.toContain('2024');
    expect(keys).not.toContain('do');
  });

  it('tiêu đề có trọng số cao hơn nội dung; bỏ thẻ HTML', () => {
    const keywords = extractKeywords({
      title: 'Legging pilates',
      bodyHtml: '<p>pilates <b>pilates</b> áo croptop</p><script>x</script>',
    });
    const byKey = new Map(keywords.map((keyword) => [keyword.key, keyword]));
    expect(keywords[0]?.key).toBe('pilates');
    expect(byKey.get('pilates')?.weight).toBe(3 + 2);
    expect(byKey.get('legging')?.weight).toBe(3);
    expect(byKey.get('croptop')?.weight).toBe(1);
    expect(byKey.has('x')).toBe(false);
    expect(extractKeywords({ title: '', bodyHtml: '<p>croptop</p>' })[0]?.term).toBe('croptop');
  });

  it('giới hạn số từ khoá', () => {
    expect(extractKeywords({ title: 'alpha beta gamma delta', bodyHtml: '', max: 2 })).toHaveLength(2);
    expect(extractKeywords({ title: 'alpha beta gamma delta', bodyHtml: '', max: 0 })).toEqual([]);
  });

  it('giữ từ gốc có dấu để hiển thị, khoá không dấu để so khớp', () => {
    const [keyword] = extractKeywords({ title: 'dưỡng', bodyHtml: '' });
    expect(keyword).toMatchObject({ term: 'dưỡng', key: 'duong', size: 1 });
  });

  it('sinh cụm 2 và 3 âm tiết liền nhau, kèm âm tiết đơn', () => {
    const keys = keysOf('Kem chống nắng');
    expect(keys).toEqual(expect.arrayContaining(['kem', 'chong', 'nang', 'kem chong', 'chong nang', 'kem chong nang']));
    expect(keysOf('alpha beta gamma delta')).not.toContain('alpha beta gamma delta');
  });

  it('cụm hiển thị bằng chữ gốc có dấu', () => {
    const phrase = extractKeywords({ title: 'Son lì', bodyHtml: '' }).find((keyword) => keyword.key === 'son li');
    expect(phrase).toMatchObject({ term: 'son lì', size: 2 });
  });

  it('cụm không vượt qua dấu câu, thẻ khối và từ dừng', () => {
    expect(keysOf('Son lì, kem nền')).not.toContain('li kem');
    expect(keysOf('', '<p>son lì</p><p>kem nền</p>')).not.toContain('li kem');
    expect(keysOf('son cho kem')).not.toContain('son kem');
    expect(keysOf('son lì 2024 kem')).not.toContain('li kem');
  });

  it('thẻ trong dòng không cắt cụm', () => {
    expect(keysOf('', '<p>son <b>lì</b> mới</p>')).toContain('son li');
  });

  it('âm tiết 2 chữ cái được giữ khi nằm trong cụm', () => {
    const keys = keysOf('áo khoác', '');
    expect(keys).toContain('ao khoac');
    expect(keysOf('da dầu')).toContain('da dau');
    expect(keysOf('lì kem')).toContain('li kem');
  });

  it('âm tiết 2 chữ cái đứng một mình chỉ giữ nếu là danh từ ngắn cho phép', () => {
    const keys = keysOf('áo da mũ ví vớ mi nơ lì bộ');
    expect(keys).toEqual(expect.arrayContaining(['ao', 'da', 'mu', 'vi', 'vo', 'mi', 'no']));
    expect(keys).not.toContain('li');
    expect(keys).not.toContain('bo');
  });

  it('âm tiết 1 chữ cái không bao giờ là từ khoá', () => {
    expect(keysOf('vitamin c')).toEqual(['vitamin']);
  });

  it('"chọn", "cách" và các từ dừng mở rộng không bao giờ là từ khoá', () => {
    const stopWords = ['chọn', 'cách', 'giúp', 'người', 'tốt', 'nhất', 'những', 'nên', 'sao', 'đúng'];
    for (const word of stopWords) {
      const keys = keysOf(`Cách ${word} son`, `<p>${word} giúp ${word}</p>`);
      expect(keys.some((key) => key.split(' ').includes(normalizeVietnamese(word)))).toBe(false);
    }
    expect(keysOf('Cách chọn son')).toEqual(['son']);
  });

  it('từ dừng kiểm theo dạng có dấu: "môi" và "đồ" không bị coi là "mới" và "đó"', () => {
    expect(keysOf('môi')).toEqual(['moi']);
    expect(keysOf('đồ tập')).toEqual(expect.arrayContaining(['tap', 'do tap']));
    expect(keysOf('mới')).toEqual([]);
    expect(keysOf('đó')).toEqual([]);
  });

  it('bài viết không dấu: từ dừng dùng danh sách riêng, từ mơ hồ vẫn giữ', () => {
    expect(keysOf('chon son cho moi')).toEqual(expect.arrayContaining(['son', 'moi']));
    expect(keysOf('chon son cho moi')).not.toContain('chon');
    expect(keysOf('chon son cho moi')).not.toContain('cho');
  });

  it('trọng số = 3 nếu có trong tiêu đề, cộng số lần ở thân bài (tối đa 3)', () => {
    const byKey = new Map(extractKeywords({ title: 'son', bodyHtml: '<p>son</p><p>son</p><p>son</p><p>son</p><p>son</p><p>kem</p>' }).map((k) => [k.key, k.weight]));
    expect(byKey.get('son')).toBe(3 + 3);
    expect(byKey.get('kem')).toBe(1);
  });

  it('cụm lặp một từ liền nhau không thành từ khoá', () => {
    expect(keysOf('pilates pilates')).toEqual(['pilates']);
  });

  it('thứ tự ổn định: trọng số giảm dần, cụm dài trước, rồi theo khoá', () => {
    const first = extractKeywords({ title: 'Kem chống nắng da dầu', bodyHtml: '<p>kem nền</p>' });
    const second = extractKeywords({ title: 'Kem chống nắng da dầu', bodyHtml: '<p>kem nền</p>' });
    expect(second).toEqual(first);
    for (let i = 1; i < first.length; i += 1) expect(first[i - 1]!.weight).toBeGreaterThanOrEqual(first[i]!.weight);
  });

  it('không vượt quá số ứng viên tối đa', () => {
    const words = Array.from({ length: 400 }, (_, i) => `tu${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}x`);
    expect(extractKeywords({ title: '', bodyHtml: `<p>${words.join(' ')}</p>` })).toHaveLength(KEYWORD_CANDIDATE_LIMIT);
  });
});
