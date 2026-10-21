import { describe, expect, it } from 'vitest';
import { parseWidgetConfig } from '@/server/db/widgetConfig';

describe('parseWidgetConfig (JSONB)', () => {
  it('parses string booleans from EAV migrate', () => {
    const cfg = parseWidgetConfig({
      enable_quick_view: 'true',
      show_quantity: 'false',
      product_thumb_count: '6',
    });
    expect(cfg.enable_quick_view).toBe(true);
    expect(cfg.show_quantity).toBe(false);
    expect(cfg.product_thumb_count).toBe(6);
  });

  it('parses native JSON booleans', () => {
    const cfg = parseWidgetConfig({
      enable_add_to_cart: false,
      show_price: true,
    });
    expect(cfg.enable_add_to_cart).toBe(false);
    expect(cfg.show_price).toBe(true);
  });
});
