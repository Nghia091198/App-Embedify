// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, useLocation, useNavigate } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TourOverlay } from '@/client/components/onboarding/TourOverlay';
import { FIRST_BLOCK_TOUR, TOURS, TourAdvance, TourId, TourTarget } from '@/client/content/onboardingTour';
import { TourPicker } from '@/client/components/onboarding/TourPicker';
import { TourProvider } from '@/client/components/onboarding/TourProvider';
import { useTour } from '@/client/stores/tourStore';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let navigateTo: (path: string) => void = () => undefined;
let startTour: () => void = () => undefined;
let openPicker: () => void = () => undefined;
let currentPath = '';

function Harness() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const tour = useTour();
  navigateTo = (path) => void navigate(path);
  startTour = () => tour.start(TourId.FirstBlock);
  openPicker = tour.openPicker;
  currentPath = pathname;
  const onList = /^\/content\/[a-z]+$/.test(pathname);
  const onEditor = pathname.split('/').filter(Boolean).length >= 3;
  return (
    <div>
      <a data-tour={TourTarget.NavContent} href="#nav">Thiết lập nội dung</a>
      {onList ? <button data-tour={TourTarget.ContentOpen}>+ Gắn block</button> : null}
      {onEditor ? (
        <>
          <button data-tour={TourTarget.AddBlock}>Thêm block</button>
          <div data-tour={TourTarget.BlockProducts}>Sản phẩm</div>
          <button data-tour={TourTarget.Save}>Lưu &amp; xuất bản</button>
          <a data-tour={TourTarget.ViewLive} href="#live">Xem trên website</a>
        </>
      ) : null}
    </div>
  );
}

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const visible = this.hasAttribute('data-tour');
    return { top: 100, left: 100, width: visible ? 120 : 0, height: visible ? 40 : 0, right: 220, bottom: 140, x: 100, y: 100, toJSON: () => ({}) } as DOMRect;
  });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

async function mount(path = '/dashboard') {
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <TourProvider>
          <Harness />
          <TourOverlay />
          <TourPicker />
        </TourProvider>
      </MemoryRouter>,
    ),
  );
}

const card = () => document.querySelector('[role="dialog"][aria-label="Hướng dẫn sử dụng"]');
const stepLabel = () => card()?.querySelector('span')?.textContent ?? null;
const buttonByText = (text: string) => [...(card()?.querySelectorAll('button') ?? [])].find((button) => button.textContent?.trim() === text) as HTMLButtonElement | undefined;

async function go(path: string) {
  await act(async () => navigateTo(path));
}

async function clickTarget(target: string) {
  vi.useFakeTimers({ toFake: ['setTimeout'] });
  await act(async () => (document.querySelector(`[data-tour="${target}"]`) as HTMLElement).click());
  await act(async () => {
    vi.runAllTimers();
  });
  vi.useRealTimers();
}

describe('hành trình "Gắn block đầu tiên"', () => {
  it('dữ liệu: 6 bước, bước chờ chuyển trang luôn nói rõ trang cần tới', () => {
    expect(FIRST_BLOCK_TOUR).toHaveLength(6);
    for (const step of FIRST_BLOCK_TOUR) {
      expect(Object.values(TourTarget)).toContain(step.target);
      if (step.advance === TourAdvance.Route) expect(step.reaches).toBeDefined();
    }
  });

  it('chưa bấm Hướng dẫn thì không hiện gì', async () => {
    await mount();
    expect(card()).toBeNull();
  });

  it('đi trọn hành trình: tự sang bước khi người dùng làm đúng thao tác', async () => {
    await mount();
    await act(async () => startTour());
    expect(stepLabel()).toBe('Bước 1/6');
    expect(card()?.textContent).toContain('Mở danh sách nội dung');

    await go('/content/articles');
    expect(stepLabel()).toBe('Bước 2/6');

    await go('/content/pages/5');
    expect(stepLabel()).toBe('Bước 3/6');

    await clickTarget(TourTarget.AddBlock);
    expect(stepLabel()).toBe('Bước 4/6');

    await act(async () => buttonByText('Tiếp')?.click());
    expect(stepLabel()).toBe('Bước 5/6');

    await clickTarget(TourTarget.Save);
    expect(stepLabel()).toBe('Bước 6/6');

    await act(async () => buttonByText('Hoàn tất')?.click());
    expect(card()).toBeNull();
    expect(currentPath).toBe('/content/pages/5');
  });

  it('bắt đầu khi đang ở danh sách nội dung thì bỏ qua bước 1', async () => {
    await mount('/content/articles');
    await act(async () => startTour());
    expect(stepLabel()).toBe('Bước 2/6');
  });

  it('làm nổi đúng phần tử đang hướng dẫn', async () => {
    await mount();
    await act(async () => startTour());
    const ring = document.querySelector('[data-tour-overlay] .ring-accent') as HTMLElement | null;
    expect(ring?.style.top).toBe('94px');
    expect(ring?.style.width).toBe('132px');
  });

  it('bước cần ở trang khác: báo rõ trang cần tới và có nút đưa tới đó', async () => {
    await mount();
    await act(async () => startTour());
    await act(async () => buttonByText('Bỏ qua bước này')?.click());
    expect(stepLabel()).toBe('Bước 2/6');
    expect(card()?.textContent).toContain('Bước này nằm ở Thiết lập nội dung');
    await act(async () => buttonByText('Mở Thiết lập nội dung')?.click());
    expect(currentPath).toBe('/content/articles');
    expect(card()?.textContent).not.toContain('Bước này nằm ở');
  });

  it('bước ở trang soạn block khi đang ở danh sách: nhắc mở một nội dung', async () => {
    await mount('/content/pages/5');
    await act(async () => startTour());
    await act(async () => buttonByText('Bỏ qua bước này')?.click());
    expect(stepLabel()).toBe('Bước 3/6');
    await go('/content/articles');
    expect(stepLabel()).toBe('Bước 3/6');
    expect(card()?.textContent).toContain('Hãy mở một nội dung để tiếp tục');
  });

  it('Esc hoặc nút X thì tắt hướng dẫn', async () => {
    await mount();
    await act(async () => startTour());
    await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(card()).toBeNull();
    await act(async () => startTour());
    await act(async () => (card()?.querySelector('button[aria-label="Tắt hướng dẫn"]') as HTMLButtonElement).click());
    expect(card()).toBeNull();
  });
});

describe('chọn hướng dẫn theo màn hình', () => {
  const picker = () => document.querySelector('[role="dialog"][aria-label="Chọn hướng dẫn"]');
  const option = (id: string) => document.querySelector(`[data-tour-option="${id}"]`) as HTMLButtonElement | null;

  it('mỗi hướng dẫn có tiêu đề, mô tả, ít nhất 2 bước, mọi bước trỏ tới phần tử có thật', () => {
    expect(TOURS.map((tour) => tour.id)).toEqual(Object.values(TourId));
    for (const tour of TOURS) {
      expect(tour.title).not.toBe('');
      expect(tour.description).not.toBe('');
      expect(tour.steps.length).toBeGreaterThanOrEqual(2);
      for (const step of tour.steps) expect(Object.values(TourTarget)).toContain(step.target);
    }
  });

  it('bấm Hướng dẫn mở danh sách màn hình, mỗi mục ghi số bước', async () => {
    await mount();
    await act(async () => openPicker());
    expect(picker()).not.toBeNull();
    for (const tour of TOURS) {
      expect(option(tour.id)?.textContent).toContain(tour.title);
      expect(option(tour.id)?.textContent).toContain(`${tour.steps.length} bước`);
    }
  });

  it('chọn một màn hình: đóng danh sách, chuyển tới đúng trang và bắt đầu hướng dẫn của trang đó', async () => {
    await mount('/content/articles');
    await act(async () => openPicker());
    await act(async () => option(TourId.Appearance)?.click());
    expect(picker()).toBeNull();
    expect(currentPath).toBe('/settings/appearance');
    expect(stepLabel()).toBe(`Bước 1/${TOURS.find((tour) => tour.id === TourId.Appearance)?.steps.length}`);
    expect(card()?.textContent).toContain('Các mục cấu hình');
  });

  it('hướng dẫn theo màn hình đi bằng nút Tiếp, bước cuối là Hoàn tất', async () => {
    await mount('/dashboard');
    await act(async () => openPicker());
    await act(async () => option(TourId.Events)?.click());
    expect(currentPath).toBe('/dashboard/events');
    const total = TOURS.find((tour) => tour.id === TourId.Events)?.steps.length ?? 0;
    for (let step = 1; step < total; step += 1) await act(async () => buttonByText('Tiếp')?.click());
    expect(stepLabel()).toBe(`Bước ${total}/${total}`);
    await act(async () => buttonByText('Hoàn tất')?.click());
    expect(card()).toBeNull();
  });

  it('đang ở đúng trang thì không chuyển trang', async () => {
    await mount('/history');
    await act(async () => openPicker());
    await act(async () => option(TourId.History)?.click());
    expect(currentPath).toBe('/history');
    expect(stepLabel()).toBe('Bước 1/3');
  });

  it('Gắn block đầu tiên bắt đầu ngay tại trang đang đứng', async () => {
    await mount('/content/articles');
    await act(async () => openPicker());
    await act(async () => option(TourId.FirstBlock)?.click());
    expect(currentPath).toBe('/content/articles');
    expect(stepLabel()).toBe('Bước 2/6');
  });

  it('Esc hoặc bấm ra ngoài thì đóng danh sách', async () => {
    await mount();
    await act(async () => openPicker());
    await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(picker()).toBeNull();
    await act(async () => openPicker());
    await act(async () => (picker()?.parentElement as HTMLElement).click());
    expect(picker()).toBeNull();
  });
});
