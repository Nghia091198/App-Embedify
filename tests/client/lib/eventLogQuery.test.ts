import { describe, expect, it } from 'vitest';
import { contentSelectOptions } from '@/client/lib/eventLogContentOptions';
import {
  DEFAULT_EVENT_LOG_PARAMS,
  eventLogLinkSearch,
  nextEventLogSearch,
  pageNumbers,
  parseEventLogParams,
  totalPagesOf,
} from '@/client/lib/eventLogQuery';

const parse = (query: string) => parseEventLogParams(new URLSearchParams(query));

describe('parseEventLogParams', () => {
  it('mặc định khi URL trống', () => {
    expect(parse('')).toEqual(DEFAULT_EVENT_LOG_PARAMS);
  });

  it('đọc đủ các tham số hợp lệ', () => {
    expect(parse('range=30d&kind=cart&content=article:5&q=%C3%A1o%20kho%C3%A1c&page=3')).toEqual({
      range: '30d',
      kind: 'cart',
      content: 'article:5',
      q: 'áo khoác',
      page: 3,
    });
  });

  it.each([
    ['range=1y', 'range', '7d'],
    ['kind=zzz', 'kind', 'all'],
    ['content=blog:5', 'content', ''],
    ['content=article', 'content', ''],
    ['content=article:5:6', 'content', ''],
    ['page=0', 'page', 1],
    ['page=-2', 'page', 1],
    ['page=1.5', 'page', 1],
    ['page=abc', 'page', 1],
    ['page=1001', 'page', 1],
    ['page=99999', 'page', 1],
  ])('giá trị sai %s thì về mặc định', (query, key, expected) => {
    expect(parse(query)[key as keyof typeof DEFAULT_EVENT_LOG_PARAMS]).toBe(expected);
  });

  it('q được cắt khoảng trắng và giới hạn 100 ký tự', () => {
    expect(parse('q=%20%20ao%20%20').q).toBe('ao');
    expect(parse(`q=${'a'.repeat(150)}`).q).toHaveLength(100);
  });

  it('chấp nhận trang 1000', () => {
    expect(parse('page=1000').page).toBe(1000);
  });
});

describe('nextEventLogSearch', () => {
  it('đặt giá trị khác mặc định, xoá khi về mặc định', () => {
    const withKind = nextEventLogSearch(new URLSearchParams(), { kind: 'cart' });
    expect(withKind.toString()).toBe('kind=cart');
    expect(nextEventLogSearch(withKind, { kind: 'all' }).toString()).toBe('');
  });

  it('đổi bộ lọc thì về trang 1 (xoá page)', () => {
    const current = new URLSearchParams('page=4&range=30d');
    expect(nextEventLogSearch(current, { kind: 'click' }).toString()).toBe('range=30d&kind=click');
    expect(nextEventLogSearch(current, { q: 'áo' }).has('page')).toBe(false);
    expect(nextEventLogSearch(current, { content: 'page:7' }).has('page')).toBe(false);
    expect(nextEventLogSearch(current, { range: '6m' }).has('page')).toBe(false);
  });

  it('chỉ đổi trang thì giữ nguyên bộ lọc; trang 1 thì xoá tham số', () => {
    const current = new URLSearchParams('kind=cart&q=ao&page=2');
    expect(nextEventLogSearch(current, { page: 3 }).toString()).toBe('kind=cart&q=ao&page=3');
    expect(nextEventLogSearch(current, { page: 1 }).toString()).toBe('kind=cart&q=ao');
  });

  it('giữ tham số Haravan và không sửa đối tượng gốc', () => {
    const current = new URLSearchParams('orgid=123&shop=a.myharavan.com');
    const next = nextEventLogSearch(current, { range: 'today' });
    expect(next.get('orgid')).toBe('123');
    expect(next.get('shop')).toBe('a.myharavan.com');
    expect(next.get('range')).toBe('today');
    expect(current.toString()).toBe('orgid=123&shop=a.myharavan.com');
  });

  it('q rỗng xoá tham số', () => {
    expect(nextEventLogSearch(new URLSearchParams('q=ao'), { q: '' }).has('q')).toBe(false);
  });
});

describe('eventLogLinkSearch', () => {
  it('giữ tham số Haravan, thêm khoảng thời gian và loại sự kiện khác mặc định', () => {
    expect(eventLogLinkSearch('?orgid=123', { range: '30d', kind: 'cart' })).toBe('?orgid=123&range=30d&kind=cart');
  });

  it('bỏ tham số events của Tổng quan để không trùng với kind', () => {
    expect(eventLogLinkSearch('?orgid=123&range=30d&events=cart', { range: '30d', kind: 'cart' })).toBe('?orgid=123&range=30d&kind=cart');
  });

  it('mặc định thì không thêm gì; không có tham số thì trả chuỗi rỗng', () => {
    expect(eventLogLinkSearch('?orgid=123', { range: '7d', kind: 'all' })).toBe('?orgid=123');
    expect(eventLogLinkSearch('', { range: '7d', kind: 'all' })).toBe('');
  });
});

describe('pageNumbers và totalPagesOf', () => {
  it('ít trang thì hiện hết', () => {
    expect(pageNumbers(1, 1)).toEqual([1]);
    expect(pageNumbers(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('nhiều trang: đầu, cuối, trang hiện tại và hai bên, có dấu …', () => {
    expect(pageNumbers(1, 20)).toEqual([1, 2, 'gap', 20]);
    expect(pageNumbers(10, 20)).toEqual([1, 'gap', 9, 10, 11, 'gap', 20]);
    expect(pageNumbers(20, 20)).toEqual([1, 'gap', 19, 20]);
    expect(pageNumbers(3, 8)).toEqual([1, 2, 3, 4, 'gap', 8]);
  });

  it('tổng số trang làm tròn lên, tối thiểu 1', () => {
    expect(totalPagesOf(0, 20)).toBe(1);
    expect(totalPagesOf(20, 20)).toBe(1);
    expect(totalPagesOf(21, 20)).toBe(2);
    expect(totalPagesOf(128, 20)).toBe(7);
    expect(totalPagesOf(5, 0)).toBe(1);
  });
});

describe('contentSelectOptions', () => {
  const contents = [
    { content_type: 'article', content_id: '5', title: 'Top 5 áo khoác' },
    { content_type: 'page', content_id: '7', title: null },
  ] as const;

  it('có mục Tất cả nội dung đầu tiên, nhãn gồm tiêu đề và loại', () => {
    expect(contentSelectOptions(contents, '')).toEqual([
      { value: '', label: 'Tất cả nội dung' },
      { value: 'article:5', label: 'Top 5 áo khoác · Bài viết' },
      { value: 'page:7', label: 'Nội dung #7 · Trang' },
    ]);
  });

  it('nội dung đang chọn nhưng không còn trong danh sách vẫn hiện được', () => {
    const options = contentSelectOptions(contents, 'article:99');
    expect(options.at(-1)).toEqual({ value: 'article:99', label: 'Nội dung #99' });
  });
});
