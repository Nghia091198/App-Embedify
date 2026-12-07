// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsSection } from '@/client/app/routes';
import { SettingsTab } from '@/client/components/settings/SettingsTab';
import { ThemeRenderMode } from '@/shared/constants/themeContract';
import type { WidgetConfigParsed } from '@/shared/types/widget';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const CONFIG: WidgetConfigParsed = {
  show_hidden_products: false,
  max_blocks_per_content: 10,
  max_products_per_block: 15,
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

vi.mock('@/client/hooks/useConfig', () => ({
  useConfig: () => ({ config: CONFIG, loading: false, reload: vi.fn() }),
}));
vi.mock('@/client/hooks/useThemeStatus', () => ({
  useThemeStatus: () => ({ status: { declaration: null, supported: false, error: null }, loading: false, recheck: vi.fn() }),
}));
vi.mock('@/client/services/configService', () => ({ saveConfig: vi.fn() }));

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

async function render(section: SettingsSection, onSectionChange = vi.fn()) {
  await act(async () => root.render(<SettingsTab section={section} onSectionChange={onSectionChange} onBackToContent={vi.fn()} />));
  return onSectionChange;
}

function selectedTab(): string | null {
  return host.querySelector('[role="tab"][aria-selected="true"]')?.textContent ?? null;
}

function accordionTitles(): string[] {
  return [...host.querySelectorAll('button[aria-expanded]')].map((button) => button.textContent ?? '');
}

describe('SettingsTab: Giao diện và Theme & giỏ hàng là hai trang khác nhau', () => {
  it('có ba tab: Giao diện, Theme & giỏ hàng, HTML / CSS', async () => {
    await render(SettingsSection.Appearance);
    expect([...host.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent)).toEqual([
      'Giao diện',
      'Theme & giỏ hàng',
      'HTML / CSS',
    ]);
  });

  it('Giao diện: chỉ có màu, loop item, tính năng mua hàng; không có khối theme và badge giỏ', async () => {
    await render(SettingsSection.Appearance);
    expect(selectedTab()).toBe('Giao diện');
    const titles = accordionTitles().join(' | ');
    expect(titles).toContain('Màu chủ đạo Loop Item');
    expect(titles).toContain('Thiết lập Loop Item');
    expect(titles).toContain('Tính năng mua hàng');
    expect(host.textContent).not.toContain('Nhận diện lại');
    expect(host.querySelector('section[aria-label="Số lượng giỏ hàng trên theme"]')).toBeNull();
  });

  it('Theme & giỏ hàng: có khối nhận diện theme và ô badge giỏ; không có màu, loop item', async () => {
    await render(SettingsSection.Theme);
    expect(selectedTab()).toBe('Theme & giỏ hàng');
    expect(host.textContent).toContain('Nhận diện lại');
    expect(host.querySelector('section[aria-label="Số lượng giỏ hàng trên theme"]')?.textContent).toContain('Selector badge giỏ (theme)');
    expect(host.textContent).not.toContain('Màu chủ đạo Loop Item');
    expect(host.textContent).not.toContain('Thiết lập Loop Item');
  });

  it('HTML / CSS: font, CSS, cấu trúc HTML; ô badge giỏ đã chuyển sang Theme & giỏ hàng', async () => {
    await render(SettingsSection.Advanced);
    expect(selectedTab()).toBe('HTML / CSS');
    expect(host.textContent).toContain('CSS tùy chỉnh');
    expect(host.textContent).not.toContain('Selector badge giỏ (theme)');
  });

  it('bấm tab chuyển đúng mục cấu hình', async () => {
    const onSectionChange = await render(SettingsSection.Appearance);
    const tabs = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    for (const tab of tabs) await act(async () => tab.click());
    expect(onSectionChange.mock.calls.map(([section]) => section)).toEqual([
      SettingsSection.Appearance,
      SettingsSection.Theme,
      SettingsSection.Advanced,
    ]);
  });

  it('các mục cấu hình mở được cùng lúc', async () => {
    await render(SettingsSection.Appearance);
    const triggers = [...host.querySelectorAll<HTMLButtonElement>('button[aria-expanded]')];
    for (const trigger of triggers) {
      if (trigger.getAttribute('aria-expanded') === 'false') await act(async () => trigger.click());
    }
    const expanded = [...host.querySelectorAll('button[aria-expanded="true"]')];
    expect(expanded).toHaveLength(3);
  });
});
