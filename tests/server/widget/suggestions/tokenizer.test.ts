import { describe, expect, it } from 'vitest';
import { segmentKeys, stripHtml, tokenizeSegments } from '@/server/widget/suggestions/tokenizer';

describe('tokenizeSegments', () => {
  it('tách đoạn tại dấu câu, giữ chữ gốc và khoá không dấu', () => {
    const segments = tokenizeSegments('Son lì, Đỏ rượu (01)!');
    expect(segments.map((segment) => segment.map((token) => token.key))).toEqual([['son', 'li'], ['do', 'ruou'], ['01']]);
    expect(segments[1]?.[0]).toEqual({ raw: 'đỏ', key: 'do' });
  });

  it('dấu gạch nối là khoảng cách, không cắt đoạn', () => {
    expect(segmentKeys('Son dưỡng-môi')).toEqual([['son', 'duong', 'moi']]);
  });

  it('chuẩn hoá chữ gõ dạng tổ hợp về cùng khoá', () => {
    expect(segmentKeys('Lì'.normalize('NFD'))).toEqual(segmentKeys('Lì'.normalize('NFC')));
    expect(segmentKeys('Lì'.normalize('NFD'))).toEqual([['li']]);
  });

  it('rỗng hoặc toàn dấu câu thì không có đoạn nào', () => {
    expect(tokenizeSegments('')).toEqual([]);
    expect(tokenizeSegments(' ,,, --- ')).toEqual([]);
  });

  it('xuống dòng cắt đoạn', () => {
    expect(segmentKeys('son\nkem')).toEqual([['son'], ['kem']]);
  });
});

describe('stripHtml', () => {
  it('thẻ khối thành ranh giới đoạn, thẻ trong dòng thành khoảng cách', () => {
    expect(segmentKeys(stripHtml('<p>son <b>lì</b></p><p>kem</p>'))).toEqual([['son', 'li'], ['kem']]);
  });

  it('bỏ nội dung script và style, bỏ thực thể HTML', () => {
    expect(segmentKeys(stripHtml('<style>.a{color:red}</style><p>son&nbsp;lì</p><script>alert(1)</script>'))).toEqual([['son', 'li']]);
  });
});
