/** Chiều cao tối thiểu iframe chờ đo (px) — không dùng làm chiều cao seemore. */
export const PENDING_IFRAME_MIN_HEIGHT_PX = 1;

/** CSS iframe gắn tại chỗ placeholder (không append `body`). */
export function buildInPlacePendingIframeCss(): string {
  return [
    'width:100%',
    'max-width:100%',
    'border:0',
    'display:block',
    `height:${PENDING_IFRAME_MIN_HEIGHT_PX}px`,
    'min-height:0',
    'margin:0',
    'padding:0',
    'opacity:0',
    'overflow:hidden',
    'visibility:hidden',
    'pointer-events:none',
  ].join(';');
}

/** CSS ẩn skin placeholder khi iframe đã gắn cạnh (không xóa node cho tới reveal). */
export function buildHiddenPlaceholderCss(): string {
  return [
    'display:none',
    'width:0',
    'height:0',
    'margin:0',
    'padding:0',
    'border:0',
    'opacity:0',
    'overflow:hidden',
    'visibility:hidden',
  ].join(';');
}

export function buildRevealedIframeCss(heightPx: number): string {
  const h = Math.max(48, heightPx | 0);
  return [
    'width:100%',
    'max-width:100%',
    'border:0',
    'display:block',
    'overflow:hidden',
    'opacity:1',
    `height:${h}px`,
    'transition:height 0.18s ease,opacity 0.12s ease',
  ].join(';');
}

/** Iframe preload trên `body` (cũ) — không dùng nữa. */
export function isOffscreenBodyPreloadIframe(styleCssText: string): boolean {
  return /position:\s*fixed/i.test(styleCssText) && /left:\s*-9999/i.test(styleCssText);
}
