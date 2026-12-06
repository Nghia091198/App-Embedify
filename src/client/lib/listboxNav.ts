export const ListboxKey = {
  Next: 'next',
  Previous: 'previous',
  First: 'first',
  Last: 'last',
} as const;

export type ListboxKey = (typeof ListboxKey)[keyof typeof ListboxKey];

export function moveListboxIndex({ count, current, key }: { count: number; current: number; key: ListboxKey }): number {
  if (count <= 0) return -1;
  switch (key) {
    case ListboxKey.First:
      return 0;
    case ListboxKey.Last:
      return count - 1;
    case ListboxKey.Next:
      return current < 0 ? 0 : Math.min(count - 1, current + 1);
    case ListboxKey.Previous:
      return current < 0 ? count - 1 : Math.max(0, current - 1);
    default: {
      const unhandled: never = key;
      return unhandled;
    }
  }
}

export function listboxKeyOf(eventKey: string): ListboxKey | null {
  switch (eventKey) {
    case 'ArrowDown':
      return ListboxKey.Next;
    case 'ArrowUp':
      return ListboxKey.Previous;
    case 'Home':
      return ListboxKey.First;
    case 'End':
      return ListboxKey.Last;
    default:
      return null;
  }
}

export interface PopupPlacement {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  openUp: boolean;
}

const POPUP_GAP = 4;
const POPUP_MARGIN = 8;
const POPUP_MAX_HEIGHT = 288;
const POPUP_MIN_HEIGHT = 120;

export function placePopup({
  rect,
  viewportHeight,
}: {
  rect: { top: number; bottom: number; left: number; width: number };
  viewportHeight: number;
}): PopupPlacement {
  const below = viewportHeight - rect.bottom - POPUP_GAP - POPUP_MARGIN;
  const above = rect.top - POPUP_GAP - POPUP_MARGIN;
  const openUp = below < POPUP_MIN_HEIGHT && above > below;
  const room = openUp ? above : below;
  const maxHeight = Math.max(POPUP_MIN_HEIGHT, Math.min(POPUP_MAX_HEIGHT, room));
  return {
    top: openUp ? rect.top - POPUP_GAP : rect.bottom + POPUP_GAP,
    left: rect.left,
    width: rect.width,
    maxHeight,
    openUp,
  };
}
