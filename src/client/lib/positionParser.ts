import { prepareBodyForPlacement } from '@/shared/lib/mergeBodyForHaravan';
import { paragraphSlots, POSITION_END, POSITION_START } from '@/shared/lib/paragraphSlots';

export interface PositionOption {
  value: string;
  label: string;
}

const EMPTY_PARAGRAPH_LABEL = '(dòng trống)';

/**
 * Lựa chọn vị trí đặt block: đầu bài, sau từng đoạn (kèm trích đoạn), cuối bài.
 * Đếm trên body ĐÃ GỠ mã app (prepareBodyForPlacement) — đúng cách server chèn, nên "Sau đoạn N" khớp shop thật.
 */
export function buildPositionOptions(rawBodyHtml: string): PositionOption[] {
  const slots = paragraphSlots(prepareBodyForPlacement(rawBodyHtml ?? ''));
  return [
    { value: POSITION_START, label: 'Đầu bài' },
    ...slots.map((s) => ({
      value: s.position,
      label: `Sau đoạn ${s.n}: ${s.excerpt ? `«${s.excerpt}»` : EMPTY_PARAGRAPH_LABEL}`,
    })),
    { value: POSITION_END, label: 'Cuối bài' },
  ];
}
