import { describe, expect, it } from 'vitest';
import { DEFAULT_EVENT_LOG_PARAMS } from '@/client/lib/eventLogQuery';
import { trackingEventLogCsvUrl } from '@/client/services/trackingService';
import { ApiRoute } from '@/shared/constants/apiRoutes';

describe('trackingEventLogCsvUrl', () => {
  it('mặc định chỉ có range, kind và format=csv', () => {
    expect(trackingEventLogCsvUrl(DEFAULT_EVENT_LOG_PARAMS)).toBe(`${ApiRoute.AdminTrackingEventLog}?range=7d&kind=all&format=csv`);
  });

  it('mang đủ bộ lọc, không mang trang', () => {
    const url = trackingEventLogCsvUrl({ range: '30d', kind: 'cart', content: 'article:5', q: 'áo khoác', page: 4 });
    const query = new URL(url, 'https://app.test').searchParams;
    expect(Object.fromEntries(query)).toEqual({
      range: '30d',
      kind: 'cart',
      content: 'article:5',
      q: 'áo khoác',
      format: 'csv',
    });
    expect(query.has('page')).toBe(false);
  });
});
