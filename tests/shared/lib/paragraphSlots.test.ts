import { describe, expect, it } from 'vitest';
import {
  afterParagraph,
  insertPositionMarkers,
  orderedPositions,
  paragraphEndOffsets,
  paragraphNumberOf,
  paragraphSlots,
} from '@/shared/lib/paragraphSlots';
import { mergeHaravanBodyWithStaticBlocksAndWidgetFrame } from '@/shared/lib/mergeBodyForHaravan';
import type { WidgetBlockRow } from '@/shared/types/widget';

/** Đoạn ngoài + đoạn lồng trong div — trường hợp 3 cách đếm cũ cho 3 kết quả khác nhau. */
const MIXED_BODY = '<p>Mở đầu</p><div class="box"><p>Trong hộp</p></div><p>Kết luận</p>';

describe('paragraphSlots', () => {
  it('paragraphNumberOf / afterParagraph', () => {
    expect(afterParagraph(3)).toBe('after_p_3');
    expect(paragraphNumberOf('after_p_3')).toBe(3);
    expect(paragraphNumberOf('after_p_0')).toBeNull();
    expect(paragraphNumberOf('start')).toBeNull();
  });

  it('đếm MỌI </p>, kể cả đoạn lồng trong div', () => {
    expect(paragraphEndOffsets(MIXED_BODY)).toHaveLength(3);
    expect(orderedPositions(MIXED_BODY)).toEqual(['start', 'after_p_1', 'after_p_2', 'after_p_3', 'end']);
  });

  it('trích đoạn: bỏ thẻ, giải mã ký tự, cắt dài, đoạn trống → rỗng', () => {
    const slots = paragraphSlots(`<p>A &amp; <b>B</b></p><p>&nbsp;</p><p>${'x'.repeat(80)}</p>`);
    expect(slots.map((s) => s.excerpt)).toEqual(['A & B', '', `${'x'.repeat(48)}…`]);
    expect(slots[0]).toMatchObject({ position: 'after_p_1', n: 1 });
  });

  it('insertPositionMarkers: đầu, sau từng </p>, cuối', () => {
    expect(insertPositionMarkers('<p>a</p><p>b</p>', (p) => `[${p}]`)).toBe(
      '[start]<p>a</p>[after_p_1]<p>b</p>[after_p_2][end]',
    );
  });
});

describe('preview khớp vị trí server chèn', () => {
  const block = { id: 'b1', block_index: 0, title: null, position: 'after_p_2', products_cache: [] } as unknown as WidgetBlockRow;

  it('after_p_2 với đoạn lồng trong div: server và khe preview cùng nằm sau "Trong hộp"', () => {
    const merged = mergeHaravanBodyWithStaticBlocksAndWidgetFrame(MIXED_BODY, [block], {
      flags: {} as never,
      appOrigin: 'https://app.example.com',
      orgId: 'o1',
      contentType: 'page',
      contentId: '5',
    });
    const serverBefore = merged.slice(0, merged.indexOf('<!--wg:iframe-widget:0-->')).trim();
    expect(serverBefore.endsWith('<p>Trong hộp</p>')).toBe(true);

    const withMarkers = insertPositionMarkers(MIXED_BODY, (p) => `[${p}]`);
    expect(withMarkers.slice(0, withMarkers.indexOf('[after_p_2]')).endsWith('<p>Trong hộp</p>')).toBe(true);
  });
});
