import type { ProductSnapshot } from '../../../shared/types/widget.js';

/** Payload webhook `app_subscriptions/update` — Haravan có thể gửi phẳng hoặc lồng trong `app_subscription`. */
export interface HaravanSubscriptionWebhook {
  org_id?: string | number;
  orgid?: string | number;
  id?: string | number;
  client_id?: string;
  created_at?: string;
  updated_at?: string;
  expired_at?: string;
  cancelled_at?: string | null;
  name?: string;
  price?: number;
  plan_id?: string;
  quantity?: number;
  status?: string;
  app_subscription?: {
    id?: string | number;
    status?: string;
    name?: string;
    created_at?: string;
    updated_at?: string;
    activated_on?: string;
    billing_on?: string;
    trial_ends_on?: string;
    expired_at?: string;
    price?: number;
  };
}

export interface NormalizedSubscription {
  id: string | null;
  status: string;
  name: string;
  price: number | undefined;
  expired_at: string | undefined;
}

/** Payload webhook `products/update`, `products/delete`. */
export interface HaravanProductWebhookBody {
  id?: number | string;
  product_id?: number | string;
  title?: string;
  body_html?: string;
  product?: { id?: number | string };
  variants?: Array<{ id?: number | string; price?: string | number; formatted_price?: string }>;
  images?: Array<{ src?: string }>;
}

export interface VariantPrice {
  price: number | null;
  formatted: string | null;
}

/** Row `widget_blocks` thô từ Supabase — chỉ các cột webhook sản phẩm cần. `type` (không phải interface) để ép được sang Record. */
export type RawBlockProductRow = {
  id: unknown;
  product_ids: unknown;
  products_cache: unknown;
};

export interface BlockProductRemoval {
  product_ids: string[];
  products_cache: ProductSnapshot[];
  isEmpty: boolean;
}

/** Webhook đã đăng ký cho app (GET webhook.haravan.com/api/subscribe). */
export interface HaravanWebhookSubscription {
  id: string;
  event: string;
  url: string;
}

export interface WebhookSubscribeResponse {
  error?: boolean | string;
  message?: string;
}
