export interface IndicatorBox {
  left: number;
  width: number;
}

export function indicatorBoxOf(element: Pick<HTMLElement, 'offsetLeft' | 'offsetWidth'> | null | undefined): IndicatorBox | null {
  if (!element || element.offsetWidth <= 0) return null;
  return { left: element.offsetLeft, width: element.offsetWidth };
}

export function sameIndicatorBox(a: IndicatorBox | null, b: IndicatorBox | null): boolean {
  if (a === null || b === null) return a === b;
  return a.left === b.left && a.width === b.width;
}
