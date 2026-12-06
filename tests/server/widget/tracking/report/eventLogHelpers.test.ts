import { describe, expect, it } from 'vitest';
import { parseContentFilter } from '@/server/widget/tracking/loadTrackingEventLog';
import { buildContentOptions, uniqueContentRefs } from '@/server/widget/tracking/report/contentOptions';
import { buildEventsCsv, csvCell, EVENTS_CSV_HEADER } from '@/server/widget/tracking/report/eventsCsv';
import { matchProductIdsByTitle, normalizeSearchText } from '@/server/widget/tracking/report/productSearch';
import { trackingEventLogQuerySchema } from '@/shared/schemas/trackingReport';
import type { TrackingEventItem } from '@/shared/types/trackingReport';

function item(overrides: Partial<TrackingEventItem> = {}): TrackingEventItem {
  return {
    event_id: 'EventIdAAAAAAAAAAAAAAAA',
    type: 'atc_assisted',
    occurred_at: '2026-12-05T04:48:12.000Z',
    clicked_at: '2026-12-05T04:38:20.000Z',
    source: 'block',
    method: 'cart_event',
    quantity: 2,
    block_index: 1,
    content_type: 'page',
    content_id: '7',
    content_title: 'Bảng size',
    content_blog_id: null,
    product_id: '11',
    product_title: 'Áo "đẹp", dài',
    variant_title: 'Size M',
    ...overrides,
  };
}

describe('normalizeSearchText và matchProductIdsByTitle', () => {
  const rows = [
    {
      products_cache: [
        { id: '1', title: 'Áo khoác dạ dáng dài' },
        { id: '2', title: 'Quần legging Đen' },
        { id: '3', title: 'Áo sơ mi trắng' },
      ],
    },
  ];

  it('bỏ dấu, đổi đ thành d, hạ chữ thường', () => {
    expect(normalizeSearchText('Áo Khoác Đen')).toBe('ao khoac den');
  });

  it('mọi từ khoá phải có mặt, không phân biệt dấu', () => {
    expect(matchProductIdsByTitle(rows, 'ao khoac', 10)).toEqual(['1']);
    expect(matchProductIdsByTitle(rows, 'AO', 10)).toEqual(['1', '3']);
    expect(matchProductIdsByTitle(rows, 'legging den', 10)).toEqual(['2']);
    expect(matchProductIdsByTitle(rows, 'khoac trang', 10)).toEqual([]);
  });

  it('rỗng, toàn khoảng trắng hoặc giới hạn 0 thì không khớp gì', () => {
    expect(matchProductIdsByTitle(rows, '', 10)).toEqual([]);
    expect(matchProductIdsByTitle(rows, '   ', 10)).toEqual([]);
    expect(matchProductIdsByTitle(rows, 'ao', 0)).toEqual([]);
  });

  it('cắt theo giới hạn', () => {
    expect(matchProductIdsByTitle(rows, 'ao', 1)).toEqual(['1']);
  });
});

describe('parseContentFilter', () => {
  it('tách loại và id', () => {
    expect(parseContentFilter('article:5')).toEqual({ type: 'article', id: '5' });
    expect(parseContentFilter('page:abc-1')).toEqual({ type: 'page', id: 'abc-1' });
  });

  it('rỗng hoặc loại lạ thì null', () => {
    expect(parseContentFilter(undefined)).toBeNull();
    expect(parseContentFilter('blog:5')).toBeNull();
    expect(parseContentFilter('article:')).toBeNull();
  });
});

describe('uniqueContentRefs và buildContentOptions', () => {
  it('bỏ trùng và cắt theo giới hạn', () => {
    const refs = [
      { content_type: 'article', content_id: '1' },
      { content_type: 'article', content_id: '1' },
      { content_type: 'page', content_id: '1' },
      { content_type: 'page', content_id: '2' },
    ] as const;
    expect(uniqueContentRefs(refs, 10)).toHaveLength(3);
    expect(uniqueContentRefs(refs, 2)).toHaveLength(2);
  });

  it('sắp theo tiêu đề tiếng Việt, mục chưa có tiêu đề xếp cuối theo id', () => {
    const refs = [
      { content_type: 'article', content_id: '9' },
      { content_type: 'page', content_id: '3' },
      { content_type: 'article', content_id: '1' },
      { content_type: 'article', content_id: '2' },
    ] as const;
    const titles = new Map([['article:2', 'Bài B'], ['page:3', 'Ăn mặc']]);
    expect(buildContentOptions(refs, titles).map((option) => option.content_id)).toEqual(['3', '2', '1', '9']);
  });
});

describe('csvCell', () => {
  it('rỗng cho null, giữ số', () => {
    expect(csvCell(null)).toBe('');
    expect(csvCell(3)).toBe('3');
  });

  it('bao ngoặc kép khi có dấu phẩy, ngoặc kép hoặc xuống dòng, và nhân đôi ngoặc kép', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('nói "hay"')).toBe('"nói ""hay"""');
    expect(csvCell('hai\ndòng')).toBe('"hai\ndòng"');
  });

  it.each(['=1+1', '+84', '-1', '@SUM(A1)', '\tx', '\rx'])('chặn công thức bắt đầu bằng %j', (value) => {
    expect(csvCell(value).replace(/^"/, '').startsWith("'")).toBe(true);
  });

  it('số âm dạng số không bị thêm nháy', () => {
    expect(csvCell(-5)).toBe('-5');
  });
});

describe('buildEventsCsv', () => {
  it('có BOM, tiêu đề, kết thúc bằng CRLF, giờ theo múi giờ shop', () => {
    const csv = buildEventsCsv([item()], 'Asia/Ho_Chi_Minh');
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv.endsWith('\r\n')).toBe(true);
    const [header, row] = csv.slice(1).split('\r\n');
    expect(header?.split(',')).toEqual([...EVENTS_CSV_HEADER]);
    expect(row).toBe(
      '2026-12-05 11:48:12,Thêm giỏ · sau khi bấm,"Áo ""đẹp"", dài",11,Size M,2,Bảng size,7,Trang,2,Bấm lúc 11:38:20,EventIdAAAAAAAAAAAAAAAA',
    );
  });

  it('không có dòng nào thì chỉ có tiêu đề', () => {
    expect(buildEventsCsv([], 'UTC').trim().split('\r\n')).toHaveLength(1);
  });

  it('thiếu tên thì để trống', () => {
    const row = buildEventsCsv([item({ product_title: null, content_title: null, variant_title: null, quantity: null })], 'UTC')
      .slice(1)
      .split('\r\n')[1];
    expect(row?.split(',').slice(2, 7)).toEqual(['', '11', '', '', '']);
  });
});

describe('trackingEventLogQuerySchema', () => {
  it('mặc định', () => {
    expect(trackingEventLogQuerySchema.parse({})).toEqual({ range: '7d', kind: 'all', page: 1, format: 'json', q: undefined });
  });

  it('cắt khoảng trắng của q; q rỗng thành undefined', () => {
    expect(trackingEventLogQuerySchema.parse({ q: '  áo  ' }).q).toBe('áo');
    expect(trackingEventLogQuerySchema.parse({ q: '   ' }).q).toBeUndefined();
  });

  it('page là số nguyên trong 1..1000', () => {
    expect(trackingEventLogQuerySchema.parse({ page: '5' }).page).toBe(5);
    expect(trackingEventLogQuerySchema.safeParse({ page: '1.5' }).success).toBe(false);
    expect(trackingEventLogQuerySchema.safeParse({ page: '0' }).success).toBe(false);
  });
});
