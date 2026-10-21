import { describe, expect, it } from 'vitest';
import {
  buildHiddenPlaceholderCss,
  buildInPlacePendingIframeCss,
  buildRevealedIframeCss,
  isOffscreenBodyPreloadIframe,
  PENDING_IFRAME_MIN_HEIGHT_PX,
} from '@/storefront/storefrontIframeMount.js';

describe('storefrontIframeMount', () => {
  it('iframe pending gắn tại chỗ, không fixed offscreen', () => {
    const css = buildInPlacePendingIframeCss();
    expect(css).toContain(`height:${PENDING_IFRAME_MIN_HEIGHT_PX}px`);
    expect(css).not.toMatch(/position:\s*fixed/i);
    expect(css).toContain('pointer-events:none');
  });

  it('placeholder ẩn hoàn toàn khỏi layout', () => {
    expect(buildHiddenPlaceholderCss()).toContain('display:none');
  });

  it('revealed iframe có height thật', () => {
    expect(buildRevealedIframeCss(380)).toContain('height:380px');
  });

  it('nhận diện preload cũ trên body', () => {
    expect(
      isOffscreenBodyPreloadIframe('position:fixed!important;left:-9999px;top:0;'),
    ).toBe(true);
    expect(isOffscreenBodyPreloadIframe('width:100%;display:block;')).toBe(false);
  });
});
