// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ThemeSyncPolicy } from '@/client/components/plan/ThemeSyncPolicy';
import { buildPlanBenefits, THEME_SYNC_NOTE, THEME_SYNC_POLICY } from '@/client/content/planBenefits';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

describe('chính sách đồng bộ giao diện', () => {
  it('câu chính sách đúng chữ, không nằm trong danh sách quyền lợi theo giới hạn', () => {
    expect(THEME_SYNC_POLICY).toBe('Hỗ trợ đồng bộ item sản phẩm với giao diện hiện tại Anh/Chị đang dùng');
    expect(buildPlanBenefits()).not.toContain(THEME_SYNC_POLICY);
  });

  it('hiện nổi bật: tiêu đề đậm, ghi chú, ô icon vàng, nền tone nhẹ bo góc lớn', async () => {
    await act(async () => root.render(<ThemeSyncPolicy />));
    const section = host.querySelector('section[aria-label="Chính sách đồng bộ giao diện"]');
    expect(section?.className).toContain('bg-tone-gold-bg');
    expect(section?.className).toContain('rounded-xl');
    expect(section?.className).not.toMatch(/border-(primary|black)/);
    const title = [...(section?.querySelectorAll('p') ?? [])].find((p) => p.textContent === THEME_SYNC_POLICY);
    expect(title?.className).toContain('font-bold');
    expect(section?.textContent).toContain(THEME_SYNC_NOTE);
    expect(section?.querySelector('.bg-accent')).not.toBeNull();
  });

  it('không có nút khi không truyền action', async () => {
    await act(async () => root.render(<ThemeSyncPolicy />));
    expect(host.querySelector('a')).toBeNull();
  });

  it('có nút mở link mới khi truyền action', async () => {
    await act(async () => root.render(<ThemeSyncPolicy action={{ href: 'https://zalo.me/0123456789', label: 'Nhắn hỗ trợ đồng bộ' }} />));
    const link = host.querySelector('a');
    expect(link?.getAttribute('href')).toBe('https://zalo.me/0123456789');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toContain('noopener');
    expect(link?.textContent).toContain('Nhắn hỗ trợ đồng bộ');
  });
});
