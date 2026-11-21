import { type RefObject, useEffect, useRef } from 'react';
import { PREVIEW_ATTR } from '@/client/lib/previewContentHtml';

const DRAGGING_CLASS = 'wg-dragging';
const DRAG_SOURCE_CLASS = 'wg-drag-source';
const DROP_TARGET_CLASS = 'is-target';
/** Kéo tới gần mép khung cuộn trong khoảng này → tự cuộn. */
const AUTOSCROLL_EDGE_PX = 48;
const AUTOSCROLL_STEP_PX = 14;

function nearestSlot(root: HTMLElement, clientY: number): HTMLElement | null {
  let best: HTMLElement | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  root.querySelectorAll<HTMLElement>(`[${PREVIEW_ATTR.SLOT}]`).forEach((slot) => {
    const r = slot.getBoundingClientRect();
    const distance = Math.abs(r.top + r.height / 2 - clientY);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = slot;
    }
  });
  return best;
}

function autoscroll(root: HTMLElement, clientY: number): void {
  const scroller = root.closest<HTMLElement>('.overflow-y-auto');
  if (!scroller) return;
  const r = scroller.getBoundingClientRect();
  if (clientY < r.top + AUTOSCROLL_EDGE_PX) scroller.scrollTop -= AUTOSCROLL_STEP_PX;
  else if (clientY > r.bottom - AUTOSCROLL_EDGE_PX) scroller.scrollTop += AUTOSCROLL_STEP_PX;
}

/**
 * Kéo block trong preview tới khe giữa các đoạn văn (Pointer Events — chuột và cảm ứng như nhau).
 * Thả → `onDrop(blockId, position)`. Esc hoặc huỷ cử chỉ → bỏ, không đổi vị trí.
 */
export function usePreviewBlockDrag(
  rootRef: RefObject<HTMLElement | null>,
  onDrop: (blockId: string, position: string) => void,
): void {
  const onDropRef = useRef(onDrop);
  onDropRef.current = onDrop;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const onPointerDown = (down: PointerEvent) => {
      const handle = (down.target as HTMLElement).closest(`[${PREVIEW_ATTR.DRAG_HANDLE}]`);
      const blockEl = handle?.closest<HTMLElement>(`[${PREVIEW_ATTR.BLOCK_ID}]`);
      const blockId = blockEl?.getAttribute(PREVIEW_ATTR.BLOCK_ID);
      if (!handle || !blockEl || !blockId || !root.contains(handle)) return;
      down.preventDefault();

      let target: HTMLElement | null = null;
      root.classList.add(DRAGGING_CLASS);
      blockEl.classList.add(DRAG_SOURCE_CLASS);

      const setTarget = (next: HTMLElement | null) => {
        if (next === target) return;
        target?.classList.remove(DROP_TARGET_CLASS);
        next?.classList.add(DROP_TARGET_CLASS);
        target = next;
      };

      const onMove = (move: PointerEvent) => {
        if (move.pointerId !== down.pointerId) return;
        autoscroll(root, move.clientY);
        setTarget(nearestSlot(root, move.clientY));
      };

      const finish = (drop: boolean) => {
        const position = drop ? target?.getAttribute(PREVIEW_ATTR.SLOT) : null;
        setTarget(null);
        root.classList.remove(DRAGGING_CLASS);
        blockEl.classList.remove(DRAG_SOURCE_CLASS);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        window.removeEventListener('keydown', onKey);
        if (position) onDropRef.current(blockId, position);
      };
      const onUp = (up: PointerEvent) => {
        if (up.pointerId === down.pointerId) finish(true);
      };
      const onCancel = () => finish(false);
      const onKey = (key: KeyboardEvent) => {
        if (key.key === 'Escape') finish(false);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      window.addEventListener('keydown', onKey);
      setTarget(nearestSlot(root, down.clientY));
    };

    root.addEventListener('pointerdown', onPointerDown);
    return () => root.removeEventListener('pointerdown', onPointerDown);
  }, [rootRef]);
}
