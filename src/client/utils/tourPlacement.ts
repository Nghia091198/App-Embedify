export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Point {
  top: number;
  left: number;
}

const GAP = 12;
const MARGIN = 16;
const SPOTLIGHT_PADDING = 6;
const SAME_BOX_TOLERANCE_PX = 1;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

export function spotlightBox(target: Box): Box {
  return {
    top: target.top - SPOTLIGHT_PADDING,
    left: target.left - SPOTLIGHT_PADDING,
    width: target.width + SPOTLIGHT_PADDING * 2,
    height: target.height + SPOTLIGHT_PADDING * 2,
  };
}

/** Thẻ hướng dẫn: ưu tiên dưới phần tử, không đủ chỗ thì lên trên, vẫn không đủ thì sát đáy màn hình; luôn nằm trong màn hình. */
export function popoverPosition(target: Box | null, viewport: Size, popover: Size): Point {
  const maxLeft = viewport.width - popover.width - MARGIN;
  const bottomEdge = viewport.height - popover.height - MARGIN;
  if (!target) return { top: Math.max(MARGIN, bottomEdge), left: clamp((viewport.width - popover.width) / 2, MARGIN, maxLeft) };

  const spot = spotlightBox(target);
  const left = clamp(spot.left + spot.width / 2 - popover.width / 2, MARGIN, maxLeft);
  const below = spot.top + spot.height + GAP;
  if (below + popover.height <= viewport.height - MARGIN) return { top: below, left };
  const above = spot.top - GAP - popover.height;
  if (above >= MARGIN) return { top: above, left };
  return { top: Math.max(MARGIN, bottomEdge), left };
}

export function sameBox(a: Box | null, b: Box | null): boolean {
  if (a === null || b === null) return a === b;
  return (
    Math.abs(a.top - b.top) < SAME_BOX_TOLERANCE_PX &&
    Math.abs(a.left - b.left) < SAME_BOX_TOLERANCE_PX &&
    Math.abs(a.width - b.width) < SAME_BOX_TOLERANCE_PX &&
    Math.abs(a.height - b.height) < SAME_BOX_TOLERANCE_PX
  );
}
