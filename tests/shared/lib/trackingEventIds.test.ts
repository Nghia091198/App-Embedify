import { describe, expect, it } from 'vitest';
import { TRACKING_ASSISTED_SUFFIX } from '@/shared/constants/trackingReport';
import { trackEventSchema } from '@/shared/schemas/trackEvents';
import { assistedEventId, clickEventIdOf } from '@/shared/lib/trackingEventIds';

const CLICK_ID = 'AbCdEfGhIjKlMnOpQrStUvWx';

describe('assistedEventId và clickEventIdOf', () => {
  it('event_id của assisted là click_event_id + ":a"', () => {
    expect(TRACKING_ASSISTED_SUFFIX).toBe(':a');
    expect(assistedEventId(CLICK_ID)).toBe(`${CLICK_ID}:a`);
  });

  it('lấy lại lượt bấm bằng phần đầu trước dấu ":" như split_part(event_id, ":", 1)', () => {
    expect(clickEventIdOf(`${CLICK_ID}:a`)).toBe(CLICK_ID);
    expect(clickEventIdOf(assistedEventId(CLICK_ID))).toBe(CLICK_ID);
  });

  it('id không có hậu tố thì trả chính nó; id rỗng hoặc bắt đầu bằng ":" thì null', () => {
    expect(clickEventIdOf(CLICK_ID)).toBe(CLICK_ID);
    expect(clickEventIdOf('')).toBeNull();
    expect(clickEventIdOf(':a')).toBeNull();
  });

  it('id ghép vẫn qua schema ingest (độ dài tối đa 64, cho phép ":")', () => {
    const pattern = trackEventSchema.shape.event_id;
    expect(pattern.safeParse(assistedEventId(CLICK_ID)).success).toBe(true);
  });
});
