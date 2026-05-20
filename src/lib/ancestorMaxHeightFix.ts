/** Buffer px — tránh false positive khi max-height gần bằng iframe. */
export const ANCESTOR_MAX_HEIGHT_BUFFER_PX = 60;

/** Có nên gỡ max-height computed của ancestor (thấp hơn iframe thật). */
export function shouldRelaxAncestorMaxHeight(
  computedMaxHeightPx: number,
  iframeHeightPx: number,
  buffer = ANCESTOR_MAX_HEIGHT_BUFFER_PX,
): boolean {
  return (
    Number.isFinite(computedMaxHeightPx) &&
    computedMaxHeightPx > 0 &&
    computedMaxHeightPx < iframeHeightPx + buffer
  );
}

export function minOverrideMaxHeightPx(iframeHeightPx: number, buffer = ANCESTOR_MAX_HEIGHT_BUFFER_PX): number {
  return Math.ceil(iframeHeightPx + buffer * 2);
}

const SCROLL_ROOT_TAGS = new Set(['html', 'body']);

/** Không sửa overflow/max-height trên root — tránh khoá scroll cả trang. */
export function isScrollLockRiskElement(tagName: string, _className = '', _id = ''): boolean {
  return SCROLL_ROOT_TAGS.has(tagName.toLowerCase());
}

/** Có nên mở overflow:hidden khi scrollHeight < iframe (bỏ qua html/body). */
export function shouldRelaxAncestorOverflowHidden(
  scrollHeightPx: number,
  iframeHeightPx: number,
  buffer = ANCESTOR_MAX_HEIGHT_BUFFER_PX,
  tagName = '',
): boolean {
  if (isScrollLockRiskElement(tagName)) return false;
  return scrollHeightPx < iframeHeightPx + buffer;
}
