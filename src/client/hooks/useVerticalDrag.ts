import { type RefObject, useEffect, useRef } from 'react';
import { nearestRectIndex } from '@/client/lib/verticalDrag';

export const VerticalDragAttr = {
  Handle: 'data-vd-handle',
  Item: 'data-vd-id',
  Target: 'data-vd-target',
  Dragging: 'data-vd-dragging',
} as const;

const SOURCE_CLASS = 'vd-source';
const TARGET_CLASS = 'is-drop-target';
const AUTOSCROLL_EDGE_PX = 48;
const AUTOSCROLL_STEP_PX = 14;

function findScrollParent(start: HTMLElement): HTMLElement | null {
  for (let el: HTMLElement | null = start; el; el = el.parentElement) {
    const overflowY = window.getComputedStyle(el).overflowY;
    if (overflowY === 'auto' || overflowY === 'scroll') return el;
  }
  return null;
}

function autoscroll(root: HTMLElement, clientY: number): void {
  const scroller = findScrollParent(root);
  if (!scroller) return;
  const rect = scroller.getBoundingClientRect();
  if (clientY < rect.top + AUTOSCROLL_EDGE_PX) scroller.scrollTop -= AUTOSCROLL_STEP_PX;
  else if (clientY > rect.bottom - AUTOSCROLL_EDGE_PX) scroller.scrollTop += AUTOSCROLL_STEP_PX;
}

function pickTarget(root: HTMLElement, clientY: number): HTMLElement | null {
  const targets = [...root.querySelectorAll<HTMLElement>(`[${VerticalDragAttr.Target}]`)];
  const index = nearestRectIndex(
    targets.map((el) => el.getBoundingClientRect()),
    clientY,
  );
  return index >= 0 ? (targets[index] ?? null) : null;
}

export interface UseVerticalDragInput {
  rootRef: RefObject<HTMLElement | null>;
  onDrop: (dragId: string, targetId: string) => void;
}

export function useVerticalDrag({ rootRef, onDrop }: UseVerticalDragInput): void {
  const onDropRef = useRef(onDrop);
  useEffect(() => {
    onDropRef.current = onDrop;
  });

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const onPointerDown = (down: PointerEvent) => {
      if (down.pointerType === 'mouse' && down.button !== 0) return;
      const handle = (down.target as HTMLElement).closest(`[${VerticalDragAttr.Handle}]`);
      const item = handle?.closest<HTMLElement>(`[${VerticalDragAttr.Item}]`);
      const dragId = item?.getAttribute(VerticalDragAttr.Item);
      if (!handle || !item || dragId == null || !root.contains(handle)) return;
      down.preventDefault();

      let target: HTMLElement | null = null;
      root.setAttribute(VerticalDragAttr.Dragging, 'true');
      item.classList.add(SOURCE_CLASS);

      const setTarget = (next: HTMLElement | null) => {
        if (next === target) return;
        target?.classList.remove(TARGET_CLASS);
        next?.classList.add(TARGET_CLASS);
        target = next;
      };

      const onMove = (move: PointerEvent) => {
        if (move.pointerId !== down.pointerId) return;
        autoscroll(root, move.clientY);
        setTarget(pickTarget(root, move.clientY));
      };

      const finish = (drop: boolean) => {
        const targetId = drop ? target?.getAttribute(VerticalDragAttr.Target) : null;
        setTarget(null);
        root.removeAttribute(VerticalDragAttr.Dragging);
        item.classList.remove(SOURCE_CLASS);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        window.removeEventListener('keydown', onKey);
        if (targetId != null) onDropRef.current(dragId, targetId);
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
      setTarget(pickTarget(root, down.clientY));
    };

    root.addEventListener('pointerdown', onPointerDown);
    return () => root.removeEventListener('pointerdown', onPointerDown);
  }, [rootRef]);
}
