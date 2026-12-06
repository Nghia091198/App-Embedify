import { renderBlockHtml } from '@/shared/lib/blockRenderer';
import { prepareBodyForPlacement, stripAllHaravanWidgetSections } from '@/shared/lib/mergeBodyForHaravan';
import { insertPositionMarkers, paragraphNumberOf, POSITION_END, POSITION_START } from '@/shared/lib/paragraphSlots';
import type { WidgetBlockRow, WidgetPublicRenderFlags } from '@/shared/types/widget';

/** Attribute dùng chung với usePreviewBlockDrag. */
export const PREVIEW_ATTR = {
  SLOT: 'data-wg-slot',
  BLOCK_ID: 'data-wg-block-id',
  DRAG_HANDLE: 'data-wg-drag-handle',
  MOVE: 'data-wg-move',
  DELETE: 'data-wg-delete',
  TITLE_EDIT: 'data-wg-title-edit',
  TITLE_SAVE: 'data-wg-title-save',
} as const;

export const MoveDirection = { Up: 'up', Down: 'down' } as const;

/** Khe thả: ẩn bình thường, hiện khi đang kéo (CSS `.wg-dragging .wg-drop-slot`). */
const slotMarker = (position: string) =>
  `<div class="wg-drop-slot" ${PREVIEW_ATTR.SLOT}="${position}" aria-hidden="true"></div>`;

/** Thứ tự trong bài: đầu bài → sau đoạn 1, 2… → cuối bài; cùng vị trí thì theo block_index. */
function compareByPlacement(a: WidgetBlockRow, b: WidgetBlockRow): number {
  const rank = (p: string) => (p === POSITION_START ? 0 : paragraphNumberOf(p) ?? Number.MAX_SAFE_INTEGER);
  return rank(a.position) - rank(b.position) || (a.block_index ?? 0) - (b.block_index ?? 0);
}

/** Đặt block ngay sau khe của vị trí nó (block thứ 2 cùng vị trí xếp dưới block thứ 1). Khe không tồn tại → cuối bài. */
function placeBlocksAtSlots(host: HTMLElement, items: Array<{ block: WidgetBlockRow; el: HTMLElement }>): void {
  const lastPlaced = new Map<string, Element>();
  for (const { block, el } of items) {
    const anchor =
      lastPlaced.get(block.position) ??
      host.querySelector(`[${PREVIEW_ATTR.SLOT}="${block.position}"]`) ??
      host.querySelector(`[${PREVIEW_ATTR.SLOT}="${POSITION_END}"]`);
    if (anchor) anchor.after(el);
    else host.appendChild(el);
    lastPlaced.set(block.position, el);
  }
}

function iconButton(label: string, text: string, attr: string, value: string): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className =
    'inline-flex size-7 items-center justify-center rounded-md text-on-surface-variant hover:bg-subtle hover:text-on-surface';
  btn.setAttribute(attr, value);
  btn.setAttribute('aria-label', label);
  btn.title = label;
  btn.textContent = text;
  return btn;
}

function saveTitleButton(): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className =
    'inline-flex size-8 items-center justify-center rounded-lg bg-tone-green-bg text-tone-green-fg hover:opacity-90';
  btn.style.display = 'none';
  btn.setAttribute(PREVIEW_ATTR.TITLE_SAVE, '');
  btn.setAttribute('aria-label', 'Lưu tiêu đề');
  btn.title = 'Lưu tiêu đề';
  const icon = document.createElement('span');
  icon.className = 'material-symbols-rounded select-none leading-none';
  icon.style.fontSize = '20px';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = 'save';
  btn.append(icon);
  return btn;
}

function deleteButton(): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className =
    'inline-flex size-7 items-center justify-center rounded-md text-on-surface-variant hover:bg-tone-amber-bg hover:text-on-surface';
  btn.setAttribute(PREVIEW_ATTR.DELETE, '');
  btn.setAttribute('aria-label', 'Xoá block');
  btn.title = 'Xoá block';
  const icon = document.createElement('span');
  icon.className = 'material-symbols-rounded select-none leading-none';
  icon.style.fontSize = '18px';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = 'delete';
  btn.append(icon);
  return btn;
}
/** Thanh tiêu đề block trong preview: tay nắm kéo + tên + nút lên/xuống/xoá. */
function blockChrome(ordinal: number): HTMLElement {
  const chrome = document.createElement('div');
  chrome.className =
    'wg-admin-block-chrome flex min-h-9 items-center gap-2 border-b border-line bg-surface px-2 py-1.5';

  const handle = document.createElement('span');
  handle.className = 'wg-drag-handle cursor-grab select-none px-1 text-base leading-none text-on-surface-variant hover:text-on-surface';
  handle.setAttribute(PREVIEW_ATTR.DRAG_HANDLE, '');
  handle.setAttribute('aria-label', 'Kéo để đổi vị trí');
  handle.title = 'Kéo để đổi vị trí';
  handle.textContent = '⠿';

  const title = document.createElement('span');
  title.className = 'flex-1 cursor-text rounded-lg px-2 py-1 text-sm font-semibold text-on-surface hover:bg-hover';
  title.setAttribute(PREVIEW_ATTR.TITLE_EDIT, '');
  title.textContent = `Block sản phẩm ${ordinal}`;

  chrome.append(
    handle,
    title,
    iconButton('Đưa lên 1 vị trí', '↑', PREVIEW_ATTR.MOVE, MoveDirection.Up),
    iconButton('Đưa xuống 1 vị trí', '↓', PREVIEW_ATTR.MOVE, MoveDirection.Down),
    deleteButton(),
    saveTitleButton(),
  );
  return chrome;
}

export type PreviewStorefrontFlags = WidgetPublicRenderFlags;

/**
 * Preview app: mọi link storefront phải là `https://{shop_domain}/{link}` (link không double-slash).
 * - `/products/...` → `${base}/products/...`
 * - `products/...` (relative theme) → `${base}/products/...`
 */
function rewriteStorefrontLinksForPreview(root: HTMLElement, storefrontBase: string | null | undefined): void {
  const base = storefrontBase?.trim().replace(/\/$/, '');
  if (!base) return;
  root.querySelectorAll('a[href]').forEach((el) => {
    const h = el.getAttribute('href');
    if (h == null) return;
    const t = h.trim();
    if (!t || t.startsWith('#') || /^mailto:/i.test(t) || /^tel:/i.test(t)) return;
    if (/^https?:\/\//i.test(t) || t.startsWith('//')) return;
    if (t.startsWith('/')) {
      el.setAttribute('href', `${base}${t}`);
      return;
    }
    if (/^(products\/|collections\/|pages\/|blogs\/)/i.test(t)) {
      el.setAttribute('href', `${base}/${t}`);
    }
  });
}

export type BuildContentPreviewOptions = {
  activeBlockId?: string | null;
  /** STT hiển thị (1-based) theo thứ tự block trong editor. */
  blockOrdinals?: Record<string, number>;
};

/** Ghép HTML nội dung + block (chỉ browser). */
export function buildContentPreviewHtml(
  bodyHtml: string,
  blocks: WidgetBlockRow[],
  flags: PreviewStorefrontFlags,
  opts?: BuildContentPreviewOptions,
): string {
  if (typeof document === 'undefined') return stripAllHaravanWidgetSections(bodyHtml || '');
  /** Cùng nền với server (prepareBodyForPlacement) → khe `after_p_N` nằm đúng chỗ block sẽ hiện trên shop. */
  const baseArticle = prepareBodyForPlacement(bodyHtml ?? '').trim();
  const host = document.createElement('div');
  host.className = 'wg-preview-root text-sm text-on-surface';
  host.innerHTML = baseArticle
    ? insertPositionMarkers(baseArticle, slotMarker)
    : `${slotMarker(POSITION_START)}<p class="text-on-surface-variant">(Trống)</p>${slotMarker(POSITION_END)}`;
  rewriteStorefrontLinksForPreview(host, flags.product_link_base);

  if (blocks.length === 0) {
    return host.outerHTML;
  }

  const activeId = opts?.activeBlockId ?? null;
  const ordinals = opts?.blockOrdinals ?? {};
  const items = blocks
    .slice()
    .sort(compareByPlacement)
    .map((b) => {
      const html = renderBlockHtml({
        block_title: b.title,
        position: b.position,
        display_type: b.display_type,
        grid_desktop_cols: b.grid_desktop_cols,
        grid_mobile_cols: b.grid_mobile_cols,
        grid_gap_px: b.grid_gap_px,
        slider_desktop_count: b.slider_desktop_count,
        slider_mobile_count: b.slider_mobile_count,
        products: b.products_cache,
        enable_add_to_cart: flags.enable_add_to_cart,
        enable_quick_view: flags.enable_quick_view,
        show_price: flags.show_price,
        show_variants: flags.show_variants,
        show_quantity: flags.show_quantity,
        show_product_thumbs: flags.show_product_thumbs,
        product_thumb_count: flags.product_thumb_count,
        enable_contact: flags.enable_contact,
        contact_label: flags.contact_label,
        contact_url: flags.contact_url,
        product_link_base: flags.product_link_base,
      });
      const wrapper = document.createElement('div');
      wrapper.className =
        'wg-admin-preview-slot overflow-hidden rounded-xl border border-outline-variant bg-paper shadow-card';
      if (activeId != null && b.id === activeId) {
        wrapper.classList.add('ring-1', 'ring-primary/25');
      }
      wrapper.setAttribute(PREVIEW_ATTR.BLOCK_ID, b.id);
      const body = document.createElement('div');
      body.className = 'wg-admin-preview-slot-body min-h-0 px-2 py-2';
      body.innerHTML = html;
      wrapper.append(blockChrome(ordinals[b.id] ?? 1), body);
      return { block: b, el: wrapper };
    });
  placeBlocksAtSlots(host, items);
  return host.outerHTML;
}

/** Chỉ nội dung bài (strip marker + rewrite link) — dùng phía trên khung preview block. */
export function buildArticleBodyPreviewHtml(bodyHtml: string, flags: PreviewStorefrontFlags): string {
  if (typeof document === 'undefined') return '';
  const baseArticle = stripAllHaravanWidgetSections(bodyHtml ?? '').trim();
  const host = document.createElement('div');
  host.className = 'wg-preview-root text-sm text-on-surface';
  host.innerHTML = baseArticle ? baseArticle : '<p class="text-on-surface-variant">(Trống)</p>';
  rewriteStorefrontLinksForPreview(host, flags.product_link_base);
  return host.outerHTML;
}

/** HTML một block (preview admin — không ghép bài viết). */
export function buildSingleBlockPreviewHtml(
  block: WidgetBlockRow,
  flags: PreviewStorefrontFlags,
): string {
  return renderBlockHtml({
    block_title: block.title,
    position: block.position,
    display_type: block.display_type,
    grid_desktop_cols: block.grid_desktop_cols,
    grid_mobile_cols: block.grid_mobile_cols,
    grid_gap_px: block.grid_gap_px,
    slider_desktop_count: block.slider_desktop_count,
    slider_mobile_count: block.slider_mobile_count,
    products: block.products_cache,
    enable_add_to_cart: flags.enable_add_to_cart,
    enable_quick_view: flags.enable_quick_view,
    show_price: flags.show_price,
    show_variants: flags.show_variants,
    show_quantity: flags.show_quantity,
    show_product_thumbs: flags.show_product_thumbs,
    product_thumb_count: flags.product_thumb_count,
    enable_contact: flags.enable_contact,
    contact_label: flags.contact_label,
    contact_url: flags.contact_url,
    product_link_base: flags.product_link_base,
  });
}

/** Preview admin: nội dung bài (đã strip marker) + block đang chọn. */
export function buildArticleWithActiveBlockPreviewHtml(
  bodyHtml: string,
  block: WidgetBlockRow,
  flags: PreviewStorefrontFlags,
): string {
  if (typeof document === 'undefined') return '';
  const baseArticle = stripAllHaravanWidgetSections(bodyHtml ?? '').trim();
  const host = document.createElement('div');
  host.className = 'wg-preview-root text-sm text-on-surface';
  host.innerHTML = baseArticle ? baseArticle : '<p class="text-on-surface-variant">(Trống)</p>';
  rewriteStorefrontLinksForPreview(host, flags.product_link_base);
  const inner = renderBlockHtml({
    block_title: block.title,
    position: block.position,
    display_type: block.display_type,
    grid_desktop_cols: block.grid_desktop_cols,
    grid_mobile_cols: block.grid_mobile_cols,
    grid_gap_px: block.grid_gap_px,
    slider_desktop_count: block.slider_desktop_count,
    slider_mobile_count: block.slider_mobile_count,
    products: block.products_cache,
    enable_add_to_cart: flags.enable_add_to_cart,
    enable_quick_view: flags.enable_quick_view,
    show_price: flags.show_price,
    show_variants: flags.show_variants,
    show_quantity: flags.show_quantity,
    show_product_thumbs: flags.show_product_thumbs,
    product_thumb_count: flags.product_thumb_count,
    enable_contact: flags.enable_contact,
    contact_label: flags.contact_label,
    contact_url: flags.contact_url,
    product_link_base: flags.product_link_base,
  });
  const slot = document.createElement('div');
  slot.className = 'wg-admin-preview-slot mt-4 border-t border-outline-variant pt-4';
  slot.innerHTML = inner;
  host.appendChild(slot);
  return host.outerHTML;
}
