import type { AdminContentListItem, ProductImage, ProductSnapshot, ProductVariant } from '../../../shared/types/widget.js';
import type { HrvImage, HrvProduct, HrvVariant } from '../types/index.js';

/**
 * Chuyển JSON sản phẩm Haravan (admin API) sang dạng app dùng. Hàm thuần — không gọi mạng.
 *   toProductSnapshot()     → ProductSnapshot đầy đủ (shape gần storefront `product.js`), lưu vào products_cache
 *   toProductListItem()     → dòng danh sách trong picker admin
 *   pickListImage()         → ảnh đại diện của article / page / product
 */

function toNumber(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : Number.parseFloat(String(v));
  return Number.isFinite(n) ? n : null;
}

const optionalString = (v: unknown): string | null => (v != null ? String(v) : null);
const nonBlankString = (v: unknown): string | null => (v != null && String(v).trim() ? String(v) : null);

export function formatMoney(amount: string | number | null | undefined, currency = '₫'): string {
  if (amount == null || amount === '') return '';
  const n = typeof amount === 'string' ? Number.parseFloat(amount) : amount;
  if (Number.isNaN(n)) return String(amount);
  return `${new Intl.NumberFormat('vi-VN').format(n)} ${currency}`.trim();
}

const formatMoneyOrNull = (v: number | null): string | null => (v == null ? null : formatMoney(v));

function stripHtml(s: unknown): string {
  if (!s) return '';
  return String(s)
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseTags(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  if (typeof v === 'string') return v.split(',').map((s) => s.trim()).filter(Boolean);
  return [];
}

function toProductImage(img: HrvImage | string | null | undefined): ProductImage | null {
  if (!img) return null;
  const obj = typeof img === 'string' ? undefined : img;
  const src = typeof img === 'string' ? img : img.src;
  if (typeof src !== 'string' || !src.trim()) return null;
  return {
    id: optionalString(obj?.id),
    src: src.trim(),
    alt: optionalString(obj?.alt),
    position: obj?.position != null ? Number(obj.position) : null,
    width: obj?.width != null ? Number(obj.width) : null,
    height: obj?.height != null ? Number(obj.height) : null,
    variant_ids: Array.isArray(obj?.variant_ids) ? obj.variant_ids.map(String) : [],
  };
}

function toProductVariant(v: HrvVariant): ProductVariant {
  const price = toNumber(v.price);
  const compare = toNumber(v.compare_at_price);
  const inv = v.inventory_quantity;
  const invNum = typeof inv === 'number' ? inv : toNumber(inv);
  const available =
    v.available === true || (typeof invNum === 'number' && invNum > 0) || v.inventory_management == null;
  return {
    id: String(v.id ?? ''),
    product_id: optionalString(v.product_id),
    title: String(v.title ?? ''),
    option1: optionalString(v.option1),
    option2: optionalString(v.option2),
    option3: optionalString(v.option3),
    sku: nonBlankString(v.sku),
    barcode: nonBlankString(v.barcode),
    price,
    compare_at_price: compare,
    formatted_price: formatMoneyOrNull(price),
    formatted_compare_at_price: formatMoneyOrNull(compare),
    available: Boolean(available),
    inventory_quantity: invNum,
    inventory_management: optionalString(v.inventory_management),
    inventory_policy: optionalString(v.inventory_policy),
    requires_shipping: v.requires_shipping !== false,
    taxable: v.taxable !== false,
    weight: toNumber(v.weight),
    weight_unit: optionalString(v.weight_unit),
    grams: toNumber(v.grams),
    position: v.position != null ? Number(v.position) : null,
    featured_image: toProductImage((v.featured_image ?? v.image) as HrvImage | string | null | undefined),
  };
}

function minOf(values: number[]): number | null {
  return values.length ? Math.min(...values) : null;
}
function maxOf(values: number[]): number | null {
  return values.length ? Math.max(...values) : null;
}

/** Path sản phẩm trên storefront: ưu tiên `url`/`link` Haravan trả về, ngược lại `/products/{handle}`. */
function storefrontProductPath(p: HrvProduct, handle: string): string {
  const apiPath = [p.url, p.link].map((x) => (x != null ? String(x).trim() : '')).find(Boolean) ?? '';
  if (apiPath) return apiPath.startsWith('/') || /^https?:\/\//i.test(apiPath) ? apiPath : `/${apiPath}`;
  return handle ? `/products/${handle}` : '';
}

function optionNames(options: unknown): string[] {
  if (!Array.isArray(options)) return [];
  return options
    .map((o: unknown) => (typeof o === 'string' ? o : String((o as { name?: unknown })?.name ?? '').trim()))
    .filter(Boolean);
}

/** JSON `/com/products/:id.json` → ProductSnapshot. */
export function toProductSnapshot(p: HrvProduct): ProductSnapshot {
  const variants = Array.isArray(p.variants) ? p.variants.map(toProductVariant) : [];
  const images = Array.isArray(p.images)
    ? p.images.map((img) => toProductImage(img)).filter((x): x is ProductImage => x != null)
    : [];
  const featured = toProductImage(p.image)?.src ?? images[0]?.src ?? null;

  const prices = variants.map((v) => v.price).filter((x): x is number => x != null);
  const compares = variants.map((v) => v.compare_at_price).filter((x): x is number => x != null);
  const priceMin = minOf(prices);
  const priceMax = maxOf(prices);
  const compareMin = minOf(compares);
  const compareMax = maxOf(compares);

  const available = p.available === true || variants.some((v) => v.available) || p.published_scope === 'global';
  const publishedAt = optionalString(p.published_at);
  const status = typeof p.status === 'string' ? p.status : null;
  const published = p.published === false ? false : Boolean(publishedAt) && status !== 'draft';
  const handle = String(p.handle ?? '');

  return {
    id: String(p.id ?? ''),
    title: String(p.title ?? ''),
    handle,
    url: storefrontProductPath(p, handle),
    description: stripHtml(p.body_html),
    body_html: typeof p.body_html === 'string' ? p.body_html : null,
    vendor: optionalString(p.vendor),
    type: optionalString(p.product_type) ?? optionalString(p.type),
    tags: parseTags(p.tags),
    options: optionNames(p.options),
    price: priceMin,
    price_min: priceMin,
    price_max: priceMax,
    price_varies: priceMin != null && priceMax != null && priceMin !== priceMax,
    compare_at_price: compareMax,
    compare_at_price_min: compareMin,
    compare_at_price_max: compareMax,
    compare_at_price_varies: compareMin != null && compareMax != null && compareMin !== compareMax,
    formatted_price: formatMoneyOrNull(priceMin),
    formatted_compare_at_price: formatMoneyOrNull(compareMax),
    available: Boolean(available),
    published,
    published_at: publishedAt,
    created_at: optionalString(p.created_at),
    updated_at: optionalString(p.updated_at),
    featured_image: featured,
    images,
    variants,
    sku: variants[0]?.sku ?? null,
  };
}

/** JSON sản phẩm (list hoặc detail) → dòng trong picker admin. */
export function toProductListItem(p: HrvProduct): AdminContentListItem {
  const variants = Array.isArray(p.variants) ? p.variants : [];
  const v0 = variants[0];
  const inv = v0?.inventory_quantity;
  const available =
    p.available === true || (typeof inv === 'number' && inv > 0) || variants.some((x) => (x?.inventory_quantity ?? 0) > 0);
  const published =
    p.published !== false && (p.published_at != null || p.status === 'active' || p.published === true);
  const thumbnail = p.image?.src ?? (Array.isArray(p.images) && p.images[0]?.src ? p.images[0].src : null) ?? null;
  return {
    id: String(p.id),
    title: String(p.title ?? ''),
    handle: String(p.handle ?? ''),
    sku: v0?.sku != null ? String(v0.sku) : undefined,
    price: v0?.price != null ? formatMoney(v0.price) : undefined,
    available,
    published: Boolean(published),
    body_html: undefined,
    thumbnail: thumbnail ?? undefined,
  };
}

const trimmedString = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

function objectSrc(v: unknown): string | null {
  if (!v || typeof v !== 'object' || !('src' in v)) return null;
  return trimmedString((v as { src?: unknown }).src);
}

/**
 * Ảnh đại diện từ object Haravan (article / page / product), theo thứ tự ưu tiên:
 *   image (chuỗi hoặc {src}) → thumbnail (chuỗi) → featured_image (chuỗi) → featured_media {src} → images[0] {src}
 */
export function pickListImage(row: unknown): string | null {
  if (row == null || typeof row !== 'object') return null;
  const r = row as Record<string, unknown>;
  const firstImage = Array.isArray(r.images) ? r.images[0] : undefined;
  return (
    trimmedString(r.image) ??
    objectSrc(r.image) ??
    trimmedString(r.thumbnail) ??
    trimmedString(r.featured_image) ??
    objectSrc(r.featured_media) ??
    objectSrc(firstImage)
  );
}
