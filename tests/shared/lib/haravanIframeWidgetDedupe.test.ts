import { describe, expect, it } from 'vitest';
import {
  dedupeHaravanIframeWidgetSections,
  pickDuplicatePlaceholderIndices,
} from '@/shared/lib/haravanIframeWidgetDedupe.js';

describe('dedupeHaravanIframeWidgetSections', () => {
  it('gỡ section iframe-widget trùng block index', () => {
    const slot =
      '<!--wg:embed:v1:x--><img class="wg-block-placeholder" alt="a"/>';
    const dup = [
      `<!--wg:iframe-widget:0-->${slot}<!--/wg:iframe-widget:0-->`,
      `<!--wg:iframe-widget:0-->${slot}<!--/wg:iframe-widget:0-->`,
    ].join('\n');
    const out = dedupeHaravanIframeWidgetSections(dup);
    expect((out.match(/wg:iframe-widget:0/g) || []).length).toBe(2);
    expect(out.match(/wg-block-placeholder/g)?.length).toBe(1);
  });

  it('giữ block index khác nhau', () => {
    const a = '<!--wg:iframe-widget:0--><img/><!--/wg:iframe-widget:0-->';
    const b = '<!--wg:iframe-widget:1--><img/><!--/wg:iframe-widget:1-->';
    const out = dedupeHaravanIframeWidgetSections(`${a}\n${b}`);
    expect(out).toContain('iframe-widget:0');
    expect(out).toContain('iframe-widget:1');
  });
});

describe('pickDuplicatePlaceholderIndices', () => {
  it('trả index phần tử trùng sau phần tử đầu', () => {
    expect(pickDuplicatePlaceholderIndices(['o:1:product:9:0', 'o:1:product:9:0', 'o:1:product:9:1'])).toEqual([
      1,
    ]);
  });
});
