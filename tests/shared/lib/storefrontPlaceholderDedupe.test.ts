import { describe, expect, it } from 'vitest';
import {
  countUniqueEmbedPayloadsInHtml,
  dedupeIframeWidgetIndexMarkersInHtml,
  pickDuplicatePlaceholderIndices,
  pickOrphanPlaceholderIndices,
  widgetEmbedConfigKey,
} from '@/shared/lib/storefrontPlaceholderDedupe.js';

describe('storefrontPlaceholderDedupe', () => {
  it('widgetEmbedConfigKey ổn định', () => {
    expect(widgetEmbedConfigKey({ org: 'o', ct: 'product', cid: '1', blockIndex: '0' })).toBe(
      'o:product:1:0',
    );
  });

  it('đếm embed duy nhất trong HTML', () => {
    const html =
      '<!--wg:embed:v1:abc--><!--wg:embed:v1:abc--><!--wg:embed:v1:xyz-->';
    expect(countUniqueEmbedPayloadsInHtml(html)).toBe(2);
  });

  it('pick duplicate indices', () => {
    expect(pickDuplicatePlaceholderIndices(['a', 'b', 'a', 'c', 'b'])).toEqual([2, 4]);
  });

  it('pick orphan khi nhiều skin hơn embed', () => {
    expect(pickOrphanPlaceholderIndices(3, 1)).toEqual([1, 2]);
    expect(pickOrphanPlaceholderIndices(1, 2)).toEqual([]);
  });

  it('dedupe iframe-widget index trong HTML', () => {
    const dup =
      '<!--wg:iframe-widget:0--><img class="wg-block-placeholder"/><!--/wg:iframe-widget:0-->' +
      '<!--wg:iframe-widget:0--><img class="wg-block-placeholder"/><!--/wg:iframe-widget:0-->';
    const out = dedupeIframeWidgetIndexMarkersInHtml(dup);
    expect(out.match(/wg:iframe-widget:0/g)?.length).toBe(2);
    expect(out.match(/wg-block-placeholder/g)?.length).toBe(1);
  });
});
