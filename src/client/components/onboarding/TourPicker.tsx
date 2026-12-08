import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/client/components/ui/Icon';
import { TOURS } from '@/client/content/onboardingTour';
import { useTour } from '@/client/stores/tourStore';

export function TourPicker() {
  const tour = useTour();
  const { pickerOpen, closePicker } = tour;

  useEffect(() => {
    if (!pickerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closePicker();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pickerOpen, closePicker]);

  if (!pickerOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-scrim/40 p-4" onClick={closePicker}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Chọn hướng dẫn"
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-outline-variant bg-surface text-on-surface shadow-lg"
      >
        <header className="flex items-start gap-3 border-b border-outline-variant px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold">Hướng dẫn sử dụng</h2>
            <p className="mt-0.5 text-sm text-on-surface-variant">Chọn màn hình muốn tìm hiểu. App sẽ mở đúng màn hình đó và chỉ từng phần cho bạn.</p>
          </div>
          <button
            type="button"
            aria-label="Đóng"
            onClick={closePicker}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-hover"
          >
            <Icon name="close" className="text-[22px]" />
          </button>
        </header>
        <ul className="grid grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2">
          {TOURS.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                data-tour-option={item.id}
                onClick={() => tour.start(item.id)}
                className="flex h-full w-full items-start gap-3 rounded-xl border border-outline-variant bg-surface p-4 text-left transition-colors hover:border-primary hover:bg-hover"
              >
                <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-tone-blue-bg text-tone-blue-fg">
                  <Icon name={item.icon} className="text-[22px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold">{item.title}</span>
                  <span className="mt-0.5 block text-xs text-on-surface-variant">{item.description}</span>
                  <span className="mt-1.5 block text-xs font-medium text-primary">{item.steps.length} bước</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>,
    document.body,
  );
}
