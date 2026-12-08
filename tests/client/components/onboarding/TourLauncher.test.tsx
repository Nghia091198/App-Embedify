// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TourLauncher } from '@/client/components/onboarding/TourLauncher';
import { TourContext, type TourState } from '@/client/stores/tourStore';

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

function tourState(overrides: Partial<TourState>): TourState {
  const noop = () => undefined;
  return {
    active: false,
    tour: null,
    stepIndex: 0,
    step: null,
    total: 0,
    pickerOpen: false,
    openPicker: noop,
    closePicker: noop,
    start: noop,
    stop: noop,
    next: noop,
    back: noop,
    ...overrides,
  };
}

describe('TourLauncher', () => {
  it('nút tròn có thẻ "Xem hướng dẫn thao tác" khi hover, bấm thì mở danh sách hướng dẫn', async () => {
    const openPicker = vi.fn();
    await act(async () =>
      root.render(
        <TourContext.Provider value={tourState({ openPicker })}>
          <TourLauncher />
        </TourContext.Provider>,
      ),
    );
    const button = host.querySelector('button[aria-label="Hướng dẫn sử dụng"]') as HTMLButtonElement;
    expect(button.className).toContain('wg-fab');
    expect(button.className).toContain('size-14');
    expect(button.querySelector('[data-fab-ring]')).not.toBeNull();
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    expect(button.querySelector('[data-fab-label]')?.textContent).toBe('Xem hướng dẫn thao tác');
    await act(async () => button.click());
    expect(openPicker).toHaveBeenCalledTimes(1);
  });
});
