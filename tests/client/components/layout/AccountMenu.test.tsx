// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { logout } = vi.hoisted(() => ({ logout: vi.fn() }));
vi.mock('@/client/services/authService', () => ({
  logout,
  LOGGED_OUT_LANDING: '/?logged_out=1',
  SWITCH_SHOP_URL: '/api/auth/install',
}));

import { AccountMenu } from '@/client/components/layout/AccountMenu';
import { LOGOUT_FAILED_MESSAGE } from '@/client/hooks/useAccountActions';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement;
let root: Root;
const replace = vi.fn();
const assign = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
  vi.stubGlobal('location', { ...window.location, replace, assign });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const mount = (collapsed = false) =>
  act(async () => root.render(<AccountMenu shopName="TYT Kid" loginEmail="an@shop.vn" collapsed={collapsed} />));
const trigger = () => host.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement;
const menu = () => host.querySelector('[role="menu"]');
const item = (text: string) =>
  [...host.querySelectorAll('[role="menuitem"]')].find((el) => el.textContent?.includes(text)) as HTMLButtonElement;

describe('AccountMenu', () => {
  it('bấm vào shop mở menu có Đổi shop và Đăng xuất; Esc hoặc bấm ra ngoài thì đóng', async () => {
    await mount();
    expect(menu()).toBeNull();
    await act(async () => trigger().click());
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(item('Đổi shop')).toBeTruthy();
    expect(item('Đăng xuất')).toBeTruthy();
    await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(menu()).toBeNull();
    await act(async () => trigger().click());
    await act(async () => document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    expect(menu()).toBeNull();
  });

  it('Đăng xuất thành công: về trang đã đăng xuất (không tự cấp quyền lại)', async () => {
    logout.mockResolvedValue({ ok: true });
    window.sessionStorage.setItem('embedify.orgSwitch.attempted', '1');
    await mount();
    await act(async () => trigger().click());
    await act(async () => item('Đăng xuất').click());
    expect(logout).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith('/?logged_out=1');
    expect(window.sessionStorage.getItem('embedify.orgSwitch.attempted')).toBeNull();
  });

  it('Đăng xuất lỗi: báo lỗi trong menu, ở lại trang', async () => {
    logout.mockResolvedValue({ ok: false });
    await mount();
    await act(async () => trigger().click());
    await act(async () => item('Đăng xuất').click());
    expect(replace).not.toHaveBeenCalled();
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(LOGOUT_FAILED_MESSAGE);
  });

  it('Đổi shop: sang trang cấp quyền Haravan không kèm orgid để chọn shop', async () => {
    await mount(true);
    await act(async () => trigger().click());
    await act(async () => item('Đổi shop').click());
    expect(assign).toHaveBeenCalledWith('/api/auth/install');
  });
});
