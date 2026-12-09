import { describe, expect, it } from 'vitest';
import { buildInstallUrl, readOAuthError } from '@/client/services/authService';

describe('authService', () => {
  it('buildInstallUrl giữ deep link, bỏ auth_error cũ', () => {
    expect(buildInstallUrl('?product_id=1&orgid=2&auth_error=invalid_state')).toBe(
      '/api/auth/install?product_id=1&orgid=2',
    );
  });

  it('buildInstallUrl không có query → không có dấu ?', () => {
    expect(buildInstallUrl('')).toBe('/api/auth/install');
    expect(buildInstallUrl('?auth_error=x')).toBe('/api/auth/install');
  });

  it('readOAuthError đọc mã lỗi; "%" không làm vỡ (trước đây decode 2 lần sẽ throw)', () => {
    expect(readOAuthError('?auth_error=invalid_state')).toBe('invalid_state');
    expect(readOAuthError('?auth_error=bad%25value')).toBe('bad%value');
    expect(readOAuthError('?x=1')).toBeNull();
  });
});

describe('authService — đăng xuất / đổi shop', () => {
  it('buildInstallUrl bỏ cờ logged_out để đăng nhập lại không kẹt ở trang đã đăng xuất', () => {
    expect(buildInstallUrl('?logged_out=1&orgid=2')).toBe('/api/auth/install?orgid=2');
  });
});
