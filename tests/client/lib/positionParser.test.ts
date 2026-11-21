import { describe, expect, it } from 'vitest';
import { buildPositionOptions } from '@/client/lib/positionParser';
import { buildHaravanWidgetPlaceholderMarkup } from '@/shared/lib/haravanWidgetPlaceholder';

const MERCHANT_BODY = '<p>Đoạn một</p><p>Đoạn hai</p><p>Đoạn ba</p>';

describe('buildPositionOptions', () => {
  it('đầu bài, sau từng đoạn (kèm trích đoạn), cuối bài', () => {
    expect(buildPositionOptions(MERCHANT_BODY)).toEqual([
      { value: 'start', label: 'Đầu bài' },
      { value: 'after_p_1', label: 'Sau đoạn 1: «Đoạn một»' },
      { value: 'after_p_2', label: 'Sau đoạn 2: «Đoạn hai»' },
      { value: 'after_p_3', label: 'Sau đoạn 3: «Đoạn ba»' },
      { value: 'end', label: 'Cuối bài' },
    ]);
  });

  it('body ĐÃ có block trên Haravan không làm tăng số đoạn (thẻ <p> do app chèn bị bỏ qua)', () => {
    const placeholder = buildHaravanWidgetPlaceholderMarkup('https://app.example.com', 'o1', 'page', '5', 0, 'Block', undefined);
    const bodyWithBlock = `<p>Đoạn một</p>\n${placeholder}\n<p>Đoạn hai</p><p>Đoạn ba</p>`;
    expect(buildPositionOptions(bodyWithBlock).map((o) => o.value)).toEqual([
      'start',
      'after_p_1',
      'after_p_2',
      'after_p_3',
      'end',
    ]);
  });

  it('đoạn trống được ghi rõ', () => {
    expect(buildPositionOptions('<p>&nbsp;</p>')[1]?.label).toBe('Sau đoạn 1: (dòng trống)');
  });
});
