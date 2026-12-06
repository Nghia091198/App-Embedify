// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { collapsePlanBar, isPlanBarCollapsed } from '@/client/utils/planBarDismiss';

afterEach(() => {
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('planBarDismiss', () => {
  it('chưa thu gọn thì hiện', () => {
    expect(isPlanBarCollapsed()).toBe(false);
  });

  it('thu gọn xong thì nhớ trong phiên', () => {
    collapsePlanBar();
    expect(isPlanBarCollapsed()).toBe(true);
  });

  it('không lưu sang localStorage', () => {
    collapsePlanBar();
    expect(window.localStorage.length).toBe(0);
  });

  it('giá trị lạ thì coi như chưa thu gọn', () => {
    window.sessionStorage.setItem('embedify.planBar.collapsed', 'abc');
    expect(isPlanBarCollapsed()).toBe(false);
  });

  it('sessionStorage ném lỗi thì không văng và coi như chưa thu gọn', () => {
    const original = Object.getOwnPropertyDescriptor(window, 'sessionStorage');
    Object.defineProperty(window, 'sessionStorage', {
      configurable: true,
      get: () => {
        throw new Error('blocked');
      },
    });
    try {
      expect(() => collapsePlanBar()).not.toThrow();
      expect(isPlanBarCollapsed()).toBe(false);
    } finally {
      if (original) Object.defineProperty(window, 'sessionStorage', original);
    }
  });
});
