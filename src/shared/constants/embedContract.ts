/**
 * HỢP ĐỒNG EMBED giữa server (ghi vào body_html trên Haravan) và public/widget-snippet.js (đọc trên storefront).
 * Các giá trị dưới đây ĐÃ NẰM trong body_html của các shop đang chạy — đổi giá trị = widget trên shop cũ ngừng hiển thị.
 * Test tests/shared/constants/embedContract.test.ts đối chiếu với widget-snippet.js.
 */

/** Tên marker trong comment HTML `<!--name-->` / `<!--/name-->`. */
export const EMBED_MARKER = {
  IFRAME_WIDGET: 'wg:iframe-widget',
  WIDGET_BLOCKS: 'wg:widget-blocks',
  DESC_CHECK: 'wg:desc-check',
  EMBED_V1_PREFIX: 'wg:embed:v1:',
} as const;

/** Mọi comment của app đều bắt đầu bằng chuỗi này. */
export const EMBED_COMMENT_START = '<!--wg:';

export const EMBED_CLASS = {
  PLACEHOLDER: 'wg-block-placeholder',
  PLACEHOLDER_SKIN: 'wg-ph-skin',
  EMBED_SLOT: 'wg-widget-embed',
  EDITOR_CARET: 'wg-editor-caret',
  DESC_CHECK: 'wg-desc-check',
  /** Block HTML tĩnh (fallback khi không có APP_ORIGIN): `wg-block wg-block--grid|slider`. */
  STATIC_BLOCK: 'wg-block',
} as const;

export const EMBED_DATA_ATTR = {
  BLOCK_INDEX: 'data-wg-block',
  APP: 'data-wg-app',
  CONTENT_TYPE: 'data-wg-ct',
  CONTENT_ID: 'data-wg-cid',
  ORG: 'data-wg-org',
  BLOG_ID: 'data-wg-bid',
  DESC_CHECK: 'data-wg-desc-check',
} as const;

/** URL cố định — ScriptTag trên các shop trỏ vào đây. */
export const EMBED_PUBLIC_PATH = {
  SNIPPET: '/widget-snippet.js',
  FRAME: '/widget-frame.html',
} as const;

/** Những chuỗi widget-snippet.js BẮT BUỘC nhận ra (test đối chiếu từng chuỗi). */
export const STOREFRONT_REQUIRED_TOKENS: readonly string[] = [
  EMBED_MARKER.IFRAME_WIDGET,
  EMBED_MARKER.EMBED_V1_PREFIX,
  EMBED_CLASS.PLACEHOLDER,
  EMBED_CLASS.PLACEHOLDER_SKIN,
  EMBED_CLASS.EMBED_SLOT,
  EMBED_CLASS.EDITOR_CARET,
  EMBED_CLASS.DESC_CHECK,
  EMBED_DATA_ATTR.BLOCK_INDEX,
  EMBED_DATA_ATTR.APP,
  EMBED_DATA_ATTR.CONTENT_TYPE,
  EMBED_DATA_ATTR.CONTENT_ID,
  EMBED_DATA_ATTR.ORG,
  EMBED_DATA_ATTR.BLOG_ID,
];

export const commentOpen = (name: string): string => `<!--${name}-->`;
export const commentClose = (name: string): string => `<!--/${name}-->`;

export const iframeWidgetStart = (blockIndex: number): string =>
  commentOpen(`${EMBED_MARKER.IFRAME_WIDGET}:${blockIndex}`);
export const iframeWidgetEnd = (blockIndex: number): string =>
  commentClose(`${EMBED_MARKER.IFRAME_WIDGET}:${blockIndex}`);
