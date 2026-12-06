import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listBlocksForContent: vi.fn(),
  getWidgetConfigParsed: vi.fn(),
}));
vi.mock('@/server/db/widgetBlocks.js', () => ({ listBlocksForContent: mocks.listBlocksForContent }));
vi.mock('@/server/db/widgetConfig.js', () => ({ getWidgetConfigParsed: mocks.getWidgetConfigParsed }));
vi.mock('@/server/widget/renderFlags.js', () => ({
  productLinkBaseForOrg: vi.fn(async () => null),
  publicFlags: vi.fn(() => ({})),
}));
vi.mock('@/shared/lib/blockRenderer.js', () => ({ renderBlockHtml: vi.fn(() => '<div></div>') }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { loadPublicBlocks } from '@/server/widget/publicApi/handlers';

const QUERY = { content_type: 'article' as const, content_id: '123', org_id: '1', blogId: '9', blockIndex: null };

const ROW = {
  block_index: 0,
  title: 'Gợi ý',
  product_ids: ['1'],
  grid_desktop_cols: 4,
  grid_mobile_cols: 2,
  grid_gap_px: 16,
  position: 'end',
  display_type: 'grid',
  slider_desktop_count: 4,
  slider_mobile_count: 1.5,
  products_cache: [],
  blog_id: '9',
};

const CONFIG = {
  primary_color: '#1d9e75',
  theme_page_bg: '',
  theme_page_text: '',
  theme_title_text: '',
  theme_border_color: '',
  theme_button_color: '',
  theme_link_hover_color: '',
  show_price: true,
  show_variants: false,
  custom_css: '',
  font_import_url: '',
  font_family: '',
  theme_cart_count_selector: '',
  theme_render_mode: 'embedify',
  enable_contact: false,
  contact_label: '',
  contact_url: '',
  enable_add_to_cart: true,
  enable_quick_view: false,
};

describe('loadPublicBlocks — config.tracking_enabled', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listBlocksForContent.mockResolvedValue([ROW]);
    mocks.getWidgetConfigParsed.mockResolvedValue(CONFIG);
  });
  afterEach(() => vi.unstubAllEnvs());

  async function configOf(): Promise<Record<string, unknown>> {
    const result = await loadPublicBlocks(QUERY);
    if (result.kind !== 'ok') throw new Error('Kỳ vọng kind ok');
    return (result.body as { config: Record<string, unknown> }).config;
  }

  it('TRACKING_ENABLED=true → config.tracking_enabled = true', async () => {
    vi.stubEnv('TRACKING_ENABLED', 'true');
    expect((await configOf()).tracking_enabled).toBe(true);
  });

  it('thiếu biến hoặc giá trị khác → tracking_enabled = false', async () => {
    vi.stubEnv('TRACKING_ENABLED', undefined);
    expect((await configOf()).tracking_enabled).toBe(false);
    vi.stubEnv('TRACKING_ENABLED', '1');
    expect((await configOf()).tracking_enabled).toBe(false);
  });

  it('chỉ THÊM trường: mọi trường config cũ vẫn còn nguyên', async () => {
    vi.stubEnv('TRACKING_ENABLED', 'true');
    const config = await configOf();
    for (const key of [
      'primary_color',
      'theme_page_bg',
      'show_price',
      'custom_css',
      'font_import_url',
      'font_family',
      'theme_cart_count_selector',
      'theme_render_mode',
      'enable_contact',
      'contact_label',
      'contact_url',
      'enable_add_to_cart',
      'enable_quick_view',
    ]) {
      expect(config).toHaveProperty(key);
    }
  });

  it('không có block → config rỗng (không có cờ), giữ nguyên hợp đồng cũ', async () => {
    mocks.listBlocksForContent.mockResolvedValue([]);
    vi.stubEnv('TRACKING_ENABLED', 'true');
    expect(await configOf()).toEqual({});
  });
});
