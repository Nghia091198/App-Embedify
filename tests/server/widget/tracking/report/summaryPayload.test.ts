import { describe, expect, it } from 'vitest';
import { EMPTY_TOTALS, parseSummaryPayload } from '@/server/widget/tracking/report/summaryPayload';

describe('parseSummaryPayload', () => {
  it('đọc đủ tổng, cột, sản phẩm và nội dung', () => {
    const parsed = parseSummaryPayload({
      totals: { clicks: 86, atc_direct: 15, atc_assisted: 8 },
      buckets: [{ key: '2026-12-05T00:00:00', clicks: 3, atc_direct: 2, atc_assisted: 1 }],
      top_products: [{ product_id: '11', clicks: 21, atc: 7, content_type: 'article', content_id: '5' }],
      top_contents: [{ content_type: 'article', content_id: '5', clicks: 34, atc: 11 }],
    });
    expect(parsed.totals).toEqual({ clicks: 86, atc_direct: 15, atc_assisted: 8 });
    expect(parsed.buckets).toEqual([{ key: '2026-12-05T00:00:00', clicks: 3, atc_direct: 2, atc_assisted: 1 }]);
    expect(parsed.topProducts[0]).toEqual({ product_id: '11', clicks: 21, atc: 7, content_type: 'article', content_id: '5' });
    expect(parsed.topContents[0]).toEqual({ content_type: 'article', content_id: '5', clicks: 34, atc: 11 });
  });

  it('null, sai kiểu hoặc thiếu trường thì ra số 0 và danh sách rỗng', () => {
    for (const raw of [null, undefined, 'x', 5, [], {}]) {
      const parsed = parseSummaryPayload(raw);
      expect(parsed.totals).toEqual(EMPTY_TOTALS);
      expect(parsed.buckets).toEqual([]);
      expect(parsed.topProducts).toEqual([]);
      expect(parsed.topContents).toEqual([]);
    }
  });

  it('số âm, chữ hoặc thập phân được làm sạch', () => {
    const parsed = parseSummaryPayload({ totals: { clicks: -3, atc_direct: 'abc', atc_assisted: '4' } });
    expect(parsed.totals).toEqual({ clicks: 0, atc_direct: 0, atc_assisted: 4 });
  });

  it('bỏ dòng thiếu id hoặc loại nội dung lạ; sản phẩm giữ lại nhưng bỏ loại nội dung lạ', () => {
    const parsed = parseSummaryPayload({
      buckets: [{ clicks: 1 }],
      top_products: [{ atc: 1 }, { product_id: 12, atc: 2, content_type: 'blog', content_id: '9' }],
      top_contents: [{ content_type: 'blog', content_id: '9' }, { content_type: 'page', atc: 1 }],
    });
    expect(parsed.buckets).toEqual([]);
    expect(parsed.topProducts).toEqual([{ product_id: '12', clicks: 0, atc: 2, content_type: null, content_id: '9' }]);
    expect(parsed.topContents).toEqual([]);
  });
});
