// @vitest-environment happy-dom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AboutTab } from '@/client/components/AboutTab';
import type { PlanResource } from '@/client/hooks/usePlanResource';
import { PlanContext } from '@/client/stores/planStore';
import { PLAN_LIMITS, PlanId, PlanStatus } from '@/shared/constants/plans';
import { RECOMMENDED_THEMES } from '@/client/content/recommendedThemes';
import type { AdminPlanResponse } from '@/shared/types/adminApi';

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

function plan(overrides: Partial<AdminPlanResponse> = {}): AdminPlanResponse {
  return {
    enforced: true,
    plan: PlanId.Trial,
    status: PlanStatus.Trialing,
    trial_started_at: '2026-01-01T00:00:00.000Z',
    expires_at: '2026-01-15T12:00:00.000Z',
    days_left: 9,
    trial_ending: false,
    can_edit: true,
    limits: PLAN_LIMITS,
    ...overrides,
  };
}

function resource(value: AdminPlanResponse | null): PlanResource {
  return { plan: value, loading: false, failed: false, reload: vi.fn() };
}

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

async function render(node: ReactNode, value: PlanResource) {
  await act(async () =>
    root.render(
      <MemoryRouter>
        <PlanContext.Provider value={value}>{node}</PlanContext.Provider>
      </MemoryRouter>,
    ),
  );
}

describe('AboutTab', () => {
  it('có hero, 6 thẻ tính năng, khối theme và hai thẻ hỗ trợ / thông tin', async () => {
    await render(<AboutTab />, resource(null));
    expect(host.querySelector('section[aria-label="Giới thiệu Embedify"]')).not.toBeNull();
    expect(host.querySelectorAll('section[aria-label="Embedify làm được gì"] li').length).toBe(6);
    expect(host.querySelector('section[aria-label="Hỗ trợ"]')).not.toBeNull();
    expect(host.querySelector('section[aria-label="Thông tin"]')?.textContent).toContain('10 block · 15 sản phẩm / block');
    expect(host.textContent).not.toContain('Giới hạn mặc định');
  });

  it('nút Zalo và Gửi email', async () => {
    await render(<AboutTab />, resource(null));
    const zalo = [...host.querySelectorAll('a')].find((link) => link.textContent?.includes('Nhắn hỗ trợ qua Zalo'));
    expect(zalo?.getAttribute('target')).toBe('_blank');
    const mail = [...host.querySelectorAll('a')].find((link) => link.textContent?.includes('Gửi email'));
    expect(mail?.getAttribute('href')).toMatch(/^mailto:/);
  });

  it('hiển thị theme khuyên dùng từ hằng số, link demo mở tab mới', async () => {
    await render(<AboutTab />, resource(null));
    for (const theme of RECOMMENDED_THEMES) {
      const card = host.querySelector(`article[aria-label="${theme.name}"]`);
      expect(card).not.toBeNull();
      expect(card?.textContent).toContain(theme.description);
      expect(card?.textContent).toContain(theme.url);
      for (const point of theme.points) expect(card?.textContent).toContain(point);
      const link = [...(card?.querySelectorAll('a') ?? [])].find((anchor) => anchor.textContent?.includes(`Xem ${theme.name} trên Haravan`));
      expect(link?.getAttribute('href')).toBe(theme.url);
      expect(link?.getAttribute('target')).toBe('_blank');
      expect(link?.getAttribute('rel')).toContain('noopener');
    }
  });

  it('website đang dùng FOX thì báo đang dùng', async () => {
    await render(<AboutTab />, resource(null));
    const status = host.querySelector('article[aria-label="FOX Fashion"] [role="status"]');
    expect(status?.textContent).toContain('Website của bạn: đang dùng FOX');
  });

  it('website dùng theme khác thì báo chưa dùng', async () => {
    themeFamily.value = 'Dawn';
    await render(<AboutTab />, resource(null));
    const status = host.querySelector('article[aria-label="FOX Fashion"] [role="status"]');
    expect(status?.textContent).toContain('chưa dùng FOX');
    expect(status?.textContent).toContain('đang dùng theme khác');
  });

  it('chưa nhận diện được theme', async () => {
    themeFamily.value = null;
    await render(<AboutTab />, resource(null));
    const status = host.querySelector('article[aria-label="FOX Fashion"] [role="status"]');
    expect(status?.textContent).toContain('chưa nhận diện được');
  });

  it('thẻ "Đồng bộ loop với theme" được làm nổi bật: nền vàng nhạt, nhãn Nổi bật, tiêu đề đậm; các thẻ khác thì không', async () => {
    await render(<AboutTab />, resource(null));
    const cards = [...host.querySelectorAll('section[aria-label="Embedify làm được gì"] li')];
    expect(cards).toHaveLength(6);
    const highlighted = cards.filter((card) => card.getAttribute('data-highlight') === 'true');
    expect(highlighted).toHaveLength(1);
    const card = highlighted[0] as Element;
    expect(card.textContent).toContain('Đồng bộ loop với theme');
    expect(card.textContent).toContain('Dùng chính thẻ sản phẩm của theme; tự động với FOX, theme khác được cài sau khi đăng ký gói.');
    expect(card.textContent).toContain('Nổi bật');
    expect(card.className).toContain('bg-tone-gold-bg');
    expect(card.className).toContain('rounded-xl');
    expect(card.querySelector('h3')?.className).toContain('font-bold');
    expect(card.querySelector('.bg-accent')).not.toBeNull();
    for (const other of cards.filter((item) => item !== card)) {
      expect(other.className).not.toContain('bg-tone-gold-bg');
      expect(other.textContent).not.toContain('Nổi bật');
    }
  });

  it('chính sách đồng bộ giao diện được làm nổi bật, có nút nhắn hỗ trợ tới Zalo', async () => {
    await render(<AboutTab />, resource(null));
    const policy = host.querySelector('section[aria-label="Chính sách đồng bộ giao diện"]');
    expect(policy?.textContent).toContain('Hỗ trợ đồng bộ item sản phẩm với giao diện hiện tại Anh/Chị đang dùng');
    expect(policy?.textContent).toContain('Đang dùng theme khác?');
    const link = policy?.querySelector('a');
    expect(link?.textContent).toContain('Nhắn hỗ trợ đồng bộ');
    expect(link?.getAttribute('target')).toBe('_blank');
  });

  it('có thẻ Gói của bạn khi áp dụng giới hạn, ẩn khi không', async () => {
    await render(<AboutTab />, resource(plan()));
    expect(host.textContent).toContain('Gói của bạn');
    await render(<AboutTab />, resource(plan({ enforced: false })));
    expect(host.textContent).not.toContain('Gói của bạn');
  });

  it('không có nút đăng ký khi đã trả phí', async () => {
    await render(<AboutTab />, resource(plan({ plan: PlanId.Paid, status: PlanStatus.Active })));
    expect(host.textContent).not.toContain('Đăng ký gói');
  });
});
