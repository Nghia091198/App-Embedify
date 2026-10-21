import type { ProductSnapshot } from '../../../shared/types/widget.js';
import { coerceOrgId } from './parseWebhookOrgId.js';

export interface HaravanProductWebhookBody {
  id?: number | string;
  product_id?: number | string;
  title?: string;
  body_html?: string;
  product?: { id?: number | string };
  variants?: Array<{ id?: number | string; price?: string | number; formatted_price?: string }>;
  images?: Array<{ src?: string }>;
}

export function parseWebhookProductIdFromBody(body: unknown): string | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;
  const nested = b.product;
  let v: unknown = b.id ?? b.product_id;
  if ((v === undefined || v === null) && nested && typeof nested === 'object' && !Array.isArray(nested)) {
    v = (nested as Record<string, unknown>).id;
  }
  return coerceOrgId(v);
}

export function parseBlockProductIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((x) => String(x)).filter(Boolean);
}

export function parseProductsCache(raw: unknown): ProductSnapshot[] {
  if (Array.isArray(raw)) return raw as ProductSnapshot[];
  if (typeof raw === 'string') {
    try {
      const p = JSON.parse(raw) as unknown;
      return Array.isArray(p) ? (p as ProductSnapshot[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function firstVariantPriceFromProduct(
  product: HaravanProductWebhookBody,
): { price: number | null; formatted: string | null } {
  const v0 = product.variants?.[0];
  if (!v0) return { price: null, formatted: null };
  const fp = typeof v0.formatted_price === 'string' ? v0.formatted_price.trim() || null : null;
  if (typeof v0.price === 'number' && Number.isFinite(v0.price)) return { price: v0.price, formatted: fp };
  if (typeof v0.price === 'string') {
    const digits = v0.price.replace(/[^\d.,-]/g, '');
    const normalized =
      digits.includes('.') && digits.includes(',')
        ? digits.replace(/\./g, '').replace(',', '.')
        : digits.includes('.') && (digits.match(/\./g)?.length ?? 0) > 1
          ? digits.replace(/\./g, '')
          : digits.replace(/,/g, '');
    const n = Number(normalized);
    if (Number.isFinite(n)) return { price: n, formatted: fp };
  }
  return { price: null, formatted: fp };
}

export function productWebhookPatchFromBody(
  product: HaravanProductWebhookBody,
  now: string,
): Partial<ProductSnapshot> {
  const { price: nextPrice, formatted: nextFormatted } = firstVariantPriceFromProduct(product);
  const nextImage = product.images?.[0]?.src ?? null;
  const nextTitle = typeof product.title === 'string' ? product.title : null;

  return {
    ...(nextTitle != null ? { title: nextTitle } : {}),
    ...(typeof product.body_html === 'string' ? { body_html: product.body_html } : {}),
    ...(nextPrice != null ? { price: nextPrice } : {}),
    ...(nextFormatted != null ? { formatted_price: nextFormatted } : {}),
    ...(nextImage != null ? { featured_image: nextImage } : {}),
    updated_at: now,
  };
}

/** Merge snapshot cho `productId` trong `products_cache`. */
export function mergeProductIntoCache(
  cache: ProductSnapshot[],
  productId: string,
  patch: Partial<ProductSnapshot>,
): ProductSnapshot[] {
  return cache.map((item) => {
    if (String(item.id) !== String(productId)) return item;
    return { ...item, ...patch };
  });
}

/** Bỏ sản phẩm khỏi block — dùng cho `products/deleted`. */
export function removeProductFromBlockData(
  productIds: string[],
  cache: ProductSnapshot[],
  productId: string,
): { product_ids: string[]; products_cache: ProductSnapshot[]; isEmpty: boolean } {
  const newIds = productIds.filter((id) => id !== String(productId));
  const newCache = cache.filter((item) => String(item.id) !== String(productId));
  return {
    product_ids: newIds,
    products_cache: newCache,
    isEmpty: newIds.length === 0,
  };
}

export function blockRowsContainingProduct(
  rows: Array<{ id: unknown; product_ids: unknown; products_cache: unknown }>,
  productId: string,
): Array<{ id: unknown; product_ids: unknown; products_cache: unknown }> {
  return rows.filter((row) => parseBlockProductIds(row.product_ids).includes(String(productId)));
}
