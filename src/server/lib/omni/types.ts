/**
 * Kiểu dữ liệu THÔ Haravan trả về (chỉ khai báo field app đang dùng; field khác giữ qua index signature
 * để PUT lại nguyên object không mất dữ liệu).
 */

type Id = number | string;
type Extra = { [key: string]: unknown };

export interface HrvImage extends Extra {
  id?: Id;
  src?: string;
  alt?: string | null;
  position?: number;
  width?: number;
  height?: number;
  variant_ids?: Id[];
}

export interface HrvVariant extends Extra {
  id?: Id;
  product_id?: Id;
  title?: string;
  sku?: string | null;
  price?: string | number | null;
  compare_at_price?: string | number | null;
  inventory_quantity?: number | null;
}

export interface HrvProduct extends Extra {
  id: Id;
  title?: string;
  handle?: string;
  body_html?: string | null;
  body_plain?: string | null;
  published?: boolean;
  published_at?: string | null;
  variants?: HrvVariant[];
  images?: HrvImage[];
  image?: HrvImage | null;
}

export interface HrvPage extends Extra {
  id: Id;
  title?: string;
  handle?: string;
  body_html?: string | null;
}

export interface HrvBlog extends Extra {
  id: Id;
  title?: string;
  handle?: string;
}

export interface HrvArticle extends Extra {
  id: Id;
  title?: string;
  handle?: string;
  body_html?: string | null;
  blog_id?: Id;
  updated_at?: string;
}

export interface HrvCustomCollection extends Extra {
  id?: Id;
  title?: string;
  handle?: string;
}

export interface HrvShop extends Extra {
  email?: string;
  domain?: string;
  myharavan_domain?: string;
}

export interface HrvUser extends Extra {
  id?: Id;
  email?: string;
  account_owner?: boolean;
}

export interface HrvScriptTag extends Extra {
  id: number;
  src: string;
  event?: string;
  display_scope?: string;
}

export interface HrvMetafield extends Extra {
  id?: number;
  namespace: string;
  key: string;
  value: string;
  value_type?: string;
}

/** Nội dung có body_html (page / article / product) — dùng cho content.get/update. */
export type HrvContent = HrvPage | HrvArticle | HrvProduct;
