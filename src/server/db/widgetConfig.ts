import { getSupabaseAdmin } from './client.js';
import { getShopOverride } from '../widget/config/shopOverrides.js';
import { parseThemeRenderMode, ThemeRenderMode } from '../../shared/constants/themeContract.js';
import { WIDGET_DEFAULTS } from '../../shared/constants/widgetDefaults.js';
import type { WidgetConfigParsed } from '../../shared/types/widget.js';

const TTL_MS = 60_000;
const cache = new Map<string, { at: number; config: WidgetConfigParsed }>();

export function clampProductThumbCount(raw: string | number): number {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) return 4;
  return Math.min(8, Math.max(1, n));
}

/** Defaults khi shop chưa có config */
const CONFIG_DEFAULTS: WidgetConfigParsed = {
  show_hidden_products: WIDGET_DEFAULTS.SHOW_HIDDEN_PRODUCTS,
  max_blocks_per_content: WIDGET_DEFAULTS.MAX_BLOCKS_PER_CONTENT,
  max_products_per_block: WIDGET_DEFAULTS.MAX_PRODUCTS_PER_BLOCK,
  enable_add_to_cart: true,
  enable_quick_view: false,
  primary_color: '#1d9e75',
  theme_page_bg: '',
  theme_page_text: '',
  theme_title_text: '',
  theme_border_color: '',
  theme_button_color: '',
  theme_link_hover_color: '',
  show_price: true,
  show_variants: false,
  show_quantity: false,
  show_product_thumbs: true,
  product_thumb_count: 4,
  enable_contact: false,
  contact_label: 'Liên hệ',
  contact_url: '',
  custom_css: '',
  font_import_url: '',
  font_family: '',
  theme_cart_count_selector: '',
  theme_render_mode: ThemeRenderMode.Embedify,
};

/** Parse raw JSONB object từ DB thành WidgetConfigParsed */
export function parseWidgetConfig(raw: Record<string, unknown>): WidgetConfigParsed {
  const g = <T>(key: string, fallback: T): T => {
    const v = raw[key];
    return (v !== undefined && v !== null ? v : fallback) as T;
  };

  const bool = (key: string, fallback: boolean): boolean => {
    const v = raw[key];
    if (typeof v === 'boolean') return v;
    if (v === 'true') return true;
    if (v === 'false') return false;
    return fallback;
  };

  return {
    show_hidden_products: WIDGET_DEFAULTS.SHOW_HIDDEN_PRODUCTS,
    max_blocks_per_content: WIDGET_DEFAULTS.MAX_BLOCKS_PER_CONTENT,
    max_products_per_block: WIDGET_DEFAULTS.MAX_PRODUCTS_PER_BLOCK,
    enable_add_to_cart: bool('enable_add_to_cart', true),
    enable_quick_view: bool('enable_quick_view', false),
    primary_color: (g('primary_color', '#1d9e75') as string).trim() || '#1d9e75',
    theme_page_bg: (g('theme_page_bg', '') as string).trim(),
    theme_page_text: (g('theme_page_text', '') as string).trim(),
    theme_title_text: (g('theme_title_text', '') as string).trim(),
    theme_border_color: (g('theme_border_color', '') as string).trim(),
    theme_button_color: (g('theme_button_color', '') as string).trim(),
    theme_link_hover_color: (g('theme_link_hover_color', '') as string).trim(),
    show_price: bool('show_price', true),
    show_variants: bool('show_variants', false),
    show_quantity: bool('show_quantity', false),
    show_product_thumbs: bool('show_product_thumbs', true),
    product_thumb_count: clampProductThumbCount(g('product_thumb_count', 4) as string | number),
    enable_contact: bool('enable_contact', false),
    contact_label: (g('contact_label', 'Liên hệ') as string) || 'Liên hệ',
    contact_url: g('contact_url', '') as string,
    custom_css: g('custom_css', '') as string,
    font_import_url: g('font_import_url', '') as string,
    font_family: g('font_family', '') as string,
    theme_cart_count_selector: (g('theme_cart_count_selector', '') as string).trim(),
    theme_render_mode: parseThemeRenderMode(g('theme_render_mode', ThemeRenderMode.Embedify)),
  };
}

function invalidateWidgetConfigCache(orgId: string): void {
  cache.delete(orgId);
}

/** Đọc config của org — 1 query, 1 row */
export async function getWidgetConfigParsed(orgId: string): Promise<WidgetConfigParsed> {
  const hit = cache.get(orgId);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.config;

  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from('widget_config_v2')
    .select('config')
    .eq('org_id', orgId)
    .is('deleted_at', null)
    .maybeSingle();

  if (error) throw error;

  const rawConfig = (data?.config ?? {}) as Record<string, unknown>;
  const base =
    Object.keys(rawConfig).length > 0 ? parseWidgetConfig(rawConfig) : { ...CONFIG_DEFAULTS };

  const override = getShopOverride(orgId);
  const result: WidgetConfigParsed =
    override.config && Object.keys(override.config).length > 0
      ? { ...base, ...override.config }
      : base;

  cache.set(orgId, { at: Date.now(), config: result });
  return result;
}

/** Field được lưu trong DB — 3 giới hạn còn lại lấy từ widgetDefaults, không lưu. */
export type PersistedWidgetConfig = Partial<
  Omit<
    WidgetConfigParsed,
    'show_hidden_products' | 'max_blocks_per_content' | 'max_products_per_block'
  >
>;

/**
 * Lưu nhiều field config trong MỘT lần ghi (đọc config hiện tại → gộp → upsert).
 * Chỉ lưu các fields thực sự cần persist (bỏ qua constants từ widgetDefaults).
 */
export async function saveWidgetConfig(orgId: string, updates: PersistedWidgetConfig): Promise<void> {
  const admin = getSupabaseAdmin();

  const { data } = await admin
    .from('widget_config_v2')
    .select('config')
    .eq('org_id', orgId)
    .is('deleted_at', null)
    .maybeSingle();

  const existing = (data?.config ?? {}) as Record<string, unknown>;
  const merged = { ...existing, ...updates };

  const { error } = await admin.from('widget_config_v2').upsert(
    {
      org_id: orgId,
      config: merged,
      deleted_at: null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'org_id' },
  );

  if (error) throw error;
  invalidateWidgetConfigCache(orgId);
}

/** Soft delete config khi uninstall */
export async function softDeleteWidgetConfig(orgId: string): Promise<void> {
  const admin = getSupabaseAdmin();
  const { error } = await admin
    .from('widget_config_v2')
    .update({ deleted_at: new Date().toISOString() })
    .eq('org_id', orgId)
    .is('deleted_at', null);
  if (error) throw error;
  invalidateWidgetConfigCache(orgId);
}

/** Restore config khi cài lại trong 30 ngày */
export async function restoreWidgetConfig(orgId: string): Promise<void> {
  const admin = getSupabaseAdmin();
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { error } = await admin
    .from('widget_config_v2')
    .update({ deleted_at: null, updated_at: new Date().toISOString() })
    .eq('org_id', orgId)
    .not('deleted_at', 'is', null)
    .gte('deleted_at', thirtyDaysAgo);
  if (error) throw error;
  invalidateWidgetConfigCache(orgId);
}

/** @deprecated Dùng getWidgetConfigParsed thay thế */
export async function getWidgetConfigRows(orgId: string): Promise<Record<string, string>> {
  const parsed = await getWidgetConfigParsed(orgId);
  return Object.fromEntries(
    Object.entries(parsed).map(([k, v]) => [k, String(v)]),
  ) as Record<string, string>;
}
