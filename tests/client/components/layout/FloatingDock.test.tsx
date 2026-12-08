// @vitest-environment happy-dom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/client/components/support/SupportChat', () => ({
  SupportChat: ({ stackedAbove }: { stackedAbove?: ReactNode }) => (
    <div data-dock-stack>
      {stackedAbove}
      <button type="button" aria-label="Mở chat hỗ trợ" />
    </div>
  ),
}));

import { FloatingDock } from '@/client/components/layout/FloatingDock';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  window.localStorage.clear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

const mount = () => act(async () => root.render(<FloatingDock />));
const button = (label: string) => host.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement | null;

describe('FloatingDock', () => {
  it('mặc định hiện nút X, nút hướng dẫn và nút chat theo thứ tự từ trên xuống', async () => {
    await mount();
    const labels = [...host.querySelectorAll('[data-dock-stack] > button')].map((el) => el.getAttribute('aria-label'));
    expect(labels).toEqual(['Ẩn nút hướng dẫn và chat', 'Hướng dẫn sử dụng', 'Mở chat hỗ trợ']);
  });

  it('bấm X ẩn cả cụm, còn lại nút nhỏ sát mép phải để mở lại; bấm nút đó hiện lại', async () => {
    await mount();
    await act(async () => button('Ẩn nút hướng dẫn và chat')?.click());
    expect(button('Hướng dẫn sử dụng')).toBeNull();
    expect(button('Mở chat hỗ trợ')).toBeNull();
    const reopen = button('Hiện nút hướng dẫn và chat');
    expect(reopen?.className).toContain('right-0');
    await act(async () => reopen?.click());
    expect(button('Hướng dẫn sử dụng')).not.toBeNull();
    expect(button('Mở chat hỗ trợ')).not.toBeNull();
  });

  it('nhớ trạng thái ẩn khi tải lại trang', async () => {
    await mount();
    await act(async () => button('Ẩn nút hướng dẫn và chat')?.click());
    await act(async () => root.unmount());
    root = createRoot(host);
    await mount();
    expect(button('Hiện nút hướng dẫn và chat')).not.toBeNull();
    await act(async () => button('Hiện nút hướng dẫn và chat')?.click());
    await act(async () => root.unmount());
    root = createRoot(host);
    await mount();
    expect(button('Hướng dẫn sử dụng')).not.toBeNull();
  });
});
