import type { ProductImage, ProductSnapshot, ProductVariant } from '../types/widget.js';

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Ảnh swatch: `variant.featured_image` → `images[]` có `variant_ids` chứa variant. */
export function variantSwatchImageSrc(v: ProductVariant, images: ProductImage[]): string | null {
  const fromVariant = v.featured_image?.src?.trim();
  if (fromVariant) return fromVariant;
  const linked = images.find((img) => img.variant_ids?.includes(String(v.id)));
  return linked?.src?.trim() || null;
}

export function variantsForSwatchDisplay(product: ProductSnapshot): ProductVariant[] {
  const list = product.variants ?? [];
  return list.filter((v) => {
    const label = (v.option1 ?? v.title ?? '').trim();
    return Boolean(label) || Boolean(variantSwatchImageSrc(v, product.images));
  });
}

/**
 * HTML swatch phân loại — click đổi ảnh chính & `data-variant-id` (handler trong widget-frame).
 * Trả về rỗng nếu không có variant hiển thị được.
 */
export function buildVariantSwatchesHtml(product: ProductSnapshot): string {
  const variants = variantsForSwatchDisplay(product).slice(0, 12);
  if (!variants.length) return '';

  const parts = variants.map((v, i) => {
    const active = i === 0 ? ' active' : '';
    const vid = escapeHtml(String(v.id));
    const src = variantSwatchImageSrc(v, product.images);
    const label = (v.option1 ?? v.title ?? '').trim();

    if (src) {
      return (
        `<button type="button" class="wg-variant-swatch wg-thumb${active}" ` +
        `data-variant-id="${vid}" data-src="${escapeHtml(src)}" ` +
        `title="${escapeHtml(label || product.title)}" aria-label="${escapeHtml(label || 'Phân loại')}">` +
        `<img src="${escapeHtml(src)}" alt="${escapeHtml(label || product.title)}" loading="lazy" />` +
        `</button>`
      );
    }

    return (
      `<button type="button" class="wg-variant-swatch wg-variant-swatch--text${active}" ` +
      `data-variant-id="${vid}" title="${escapeHtml(label)}" aria-label="${escapeHtml(label)}">` +
      `${escapeHtml(label)}</button>`
    );
  });

  return `<div class="wg-product-variants">${parts.join('')}</div>`;
}
