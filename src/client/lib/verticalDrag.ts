export interface DragRect {
  top: number;
  height: number;
}

export function nearestRectIndex(rects: readonly DragRect[], pointerY: number): number {
  let best = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  rects.forEach((rect, index) => {
    const distance = Math.abs(rect.top + rect.height / 2 - pointerY);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = index;
    }
  });
  return best;
}

export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  const inRange = (index: number) => Number.isInteger(index) && index >= 0 && index < next.length;
  if (!inRange(from) || !inRange(to) || from === to) return next;
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved as T);
  return next;
}
