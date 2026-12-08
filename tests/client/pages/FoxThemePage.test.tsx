// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RECOMMENDED_THEMES } from '@/client/content/recommendedThemes';
import { FoxThemePage } from '@/client/pages/FoxThemePage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const themeFamily = vi.hoisted(() => ({ value: 'FOX' as string | null }));
vi.mock('@/client/services/themeService', () => ({
  getThemeStatus: vi.fn(async () => ({
    ok: true,
    data: {
      declaration: themeFamily.value ? { family: themeFamily.value, version: '1.0.0' } : null,
      supported: true,
      error: null,
    },
  })),
}));

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  themeFamily.value = 'FOX';
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

async function render() {
  await act(async () =>
    root.render(
      <MemoryRouter>
        <FoxThemePage />
      </MemoryRouter>,
    ),
  );
}

function statuses(): Element[] {
  return [...host.querySelectorAll('section[aria-label="FOX Theme"] article [role="status"]')];
}

describe('FoxThemePage', () => {
  it('có tiêu đề FOX Theme và thẻ FOX Activewear, FOX Specialty theo đúng thứ tự', async () => {
    await render();
    expect(host.querySelector('h1')?.textContent).toBe('FOX Theme');
    const names = [...host.querySelectorAll('section[aria-label="FOX Theme"] article')].map((card) => card.getAttribute('aria-label'));
    expect(names).toEqual(['FOX Activewear', 'FOX Specialty']);
  });

  it('mỗi thẻ có mô tả, điểm nổi bật và link xem theme mở tab mới', async () => {
    await render();
    for (const theme of RECOMMENDED_THEMES) {
      const card = host.querySelector(`article[aria-label="${theme.name}"]`);
      expect(card?.textContent).toContain(theme.description);
      expect(card?.textContent).toContain(theme.url);
      for (const point of theme.points) expect(card?.textContent).toContain(point);
      const link = [...(card?.querySelectorAll('a') ?? [])].find((anchor) => anchor.textContent?.includes(`Xem ${theme.name} trên Haravan`));
      expect(link?.getAttribute('href')).toBe(theme.url);
      expect(link?.getAttribute('target')).toBe('_blank');
      expect(link?.getAttribute('rel')).toContain('noopener');
    }
  });

  it('website đang dùng FOX thì mọi thẻ theme FOX báo đang dùng', async () => {
    await render();
    expect(statuses()).toHaveLength(RECOMMENDED_THEMES.length);
    for (const status of statuses()) expect(status.textContent).toContain('Website của bạn: đang dùng FOX');
  });

  it('website dùng theme khác thì báo chưa dùng', async () => {
    themeFamily.value = 'Dawn';
    await render();
    for (const status of statuses()) {
      expect(status.textContent).toContain('chưa dùng FOX');
      expect(status.textContent).toContain('đang dùng theme khác');
    }
  });

  it('chưa nhận diện được theme', async () => {
    themeFamily.value = null;
    await render();
    for (const status of statuses()) expect(status.textContent).toContain('chưa nhận diện được');
  });

  it('chính sách đồng bộ nằm đầu trang, ngay dưới tiêu đề và trước các thẻ theme', async () => {
    await render();
    const section = host.querySelector('section[aria-label="FOX Theme"]');
    const children = [...(section?.children ?? [])];
    expect(children[0]?.querySelector('h1')).not.toBeNull();
    expect(children[1]?.querySelector('section')?.getAttribute('aria-label')).toBe('Chính sách đồng bộ giao diện');
    expect(children.slice(2).every((child) => child.tagName === 'ARTICLE')).toBe(true);
  });

  it('giá FOX Activewear và FOX Specialty: 2.900.000đ, mua trực tiếp còn 2.465.000đ', async () => {
    await render();
    for (const theme of RECOMMENDED_THEMES) {
      const price = host.querySelector(`article[aria-label="${theme.name}"] [aria-label="Giá theme"]`);
      expect(price?.textContent).toContain('Giá hiện tại trên Haravan: 2.900.000đ');
      expect(price?.textContent).toContain('còn 2.465.000đ');
    }
  });

  it('chính sách đồng bộ giao diện có nút nhắn hỗ trợ tới Zalo', async () => {
    await render();
    const policy = host.querySelector('section[aria-label="Chính sách đồng bộ giao diện"]');
    expect(policy?.textContent).toContain('Hỗ trợ đồng bộ item sản phẩm với giao diện hiện tại Anh/Chị đang dùng');
    expect(policy?.textContent).toContain('Đang dùng theme khác?');
    const link = policy?.querySelector('a');
    expect(link?.textContent).toContain('Nhắn hỗ trợ đồng bộ');
    expect(link?.getAttribute('target')).toBe('_blank');
  });

  it('mỗi theme có ảnh xem trước riêng: ảnh desktop và mobile đúng tên theme', async () => {
    for (const theme of RECOMMENDED_THEMES) {
      const slug = theme.name.toLowerCase().replace(/\s+/g, '-');
      if (theme.preview.desktop) expect(theme.preview.desktop).toContain(`${slug}-home-desktop`);
      if (theme.preview.mobile) expect(theme.preview.mobile).toContain(`${slug}-home-mobile`);
    }
  });
});
