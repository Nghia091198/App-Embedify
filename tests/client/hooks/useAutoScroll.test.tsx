// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAutoScroll } from '@/client/hooks/useAutoScroll';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SCROLL_HEIGHT = 1000;
const CLIENT_HEIGHT = 300;
const AFTER_START_PAUSE_MS = 3000;

function Harness() {
  const autoScroll = useAutoScroll<HTMLDivElement>();
  return <div ref={autoScroll.ref} {...autoScroll.handlers} data-testid="box" />;
}

let host: HTMLElement;
let root: Root;
let frames: FrameRequestCallback[];

function runFrame(time: number) {
  const callbacks = frames.splice(0);
  for (const callback of callbacks) callback(time);
}

function box(): HTMLElement {
  const element = host.querySelector<HTMLElement>('[data-testid="box"]');
  if (!element) throw new Error('missing box');
  return element;
}

function mockReducedMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce && query.includes('reduce'), media: query }));
}

async function mount() {
  await act(async () => root.render(<Harness />));
}

beforeEach(() => {
  frames = [];
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal('cancelAnimationFrame', () => {
    frames = [];
  });
  vi.spyOn(performance, 'now').mockReturnValue(0);
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(SCROLL_HEIGHT);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(CLIENT_HEIGHT);
  mockReducedMotion(false);
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('useAutoScroll', () => {
  it('đứng yên lúc đầu, sau thời gian nghỉ thì tự cuộn xuống chậm', async () => {
    await mount();
    runFrame(0);
    runFrame(2000);
    expect(box().scrollTop).toBe(0);
    runFrame(AFTER_START_PAUSE_MS);
    expect(box().scrollTop).toBeGreaterThan(0);
    expect(box().scrollTop).toBeLessThanOrEqual(30);
  });

  it('rê chuột vào thì dừng, rời chuột thì chạy tiếp', async () => {
    await mount();
    runFrame(0);
    runFrame(AFTER_START_PAUSE_MS);
    const stoppedAt = box().scrollTop;
    await act(async () => box().dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })));
    runFrame(AFTER_START_PAUSE_MS + 1000);
    expect(box().scrollTop).toBe(stoppedAt);
    await act(async () => box().dispatchEvent(new PointerEvent('pointerout', { bubbles: true, pointerType: 'mouse' })));
    runFrame(AFTER_START_PAUSE_MS + 2000);
    expect(box().scrollTop).toBeGreaterThan(stoppedAt);
  });

  it('chạm vào thì dừng, thả tay 4 giây sau mới chạy tiếp', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await mount();
    runFrame(0);
    runFrame(AFTER_START_PAUSE_MS);
    const stoppedAt = box().scrollTop;
    await act(async () => box().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' })));
    await act(async () => box().dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' })));
    runFrame(AFTER_START_PAUSE_MS + 1000);
    expect(box().scrollTop).toBe(stoppedAt);
    vi.advanceTimersByTime(4000);
    runFrame(AFTER_START_PAUSE_MS + 2000);
    expect(box().scrollTop).toBeGreaterThan(stoppedAt);
    vi.useRealTimers();
  });

  it('người dùng bật giảm chuyển động thì không tự cuộn', async () => {
    mockReducedMotion(true);
    await mount();
    expect(frames).toHaveLength(0);
    expect(box().scrollTop).toBe(0);
  });

  it('gỡ component thì dừng vòng lặp', async () => {
    await mount();
    await act(async () => root.unmount());
    root = createRoot(host);
    expect(frames).toHaveLength(0);
  });
});
