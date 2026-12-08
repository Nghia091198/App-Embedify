import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router';
import { contentListPath, DEFAULT_CONTENT_TYPE, isContentEditorPath, isContentListPath } from '@/client/app/routes';
import { Button, ButtonVariant } from '@/client/components/ui/Button';
import { Icon } from '@/client/components/ui/Icon';
import { TourAdvance, TourPage } from '@/client/content/onboardingTour';
import { useCarriedNavigation } from '@/client/hooks/useCarriedNavigation';
import { useTourTargetBox } from '@/client/hooks/useTourTargetBox';
import { useTour } from '@/client/stores/tourStore';
import { popoverPosition, spotlightBox, type Size } from '@/client/utils/tourPlacement';

const POPOVER_WIDTH = 340;
const ESTIMATED_POPOVER_HEIGHT = 220;

const PAGE_LABEL: Record<TourPage, string> = {
  [TourPage.ContentList]: 'Thiết lập nội dung',
  [TourPage.ContentEditor]: 'trang soạn block của một nội dung',
};

function isOnPage(page: TourPage, pathname: string): boolean {
  switch (page) {
    case TourPage.ContentList:
      return isContentListPath(pathname);
    case TourPage.ContentEditor:
      return isContentEditorPath(pathname);
    default: {
      const unhandled: never = page;
      return unhandled;
    }
  }
}

export function TourOverlay() {
  const tour = useTour();
  const { pathname } = useLocation();
  const { go } = useCarriedNavigation();
  const step = tour.step;
  const target = useTourTargetBox(step?.target ?? null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [cardHeight, setCardHeight] = useState(ESTIMATED_POPOVER_HEIGHT);
  const { next, stop } = tour;

  useEffect(() => {
    if (step?.advance === TourAdvance.Route && step.reaches && isOnPage(step.reaches, pathname)) next();
  }, [step, pathname, next]);

  useEffect(() => {
    if (!step || step.advance !== TourAdvance.Click) return;
    const selector = `[data-tour="${step.target}"]`;
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest(selector)) window.setTimeout(next, 0);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [step, next]);

  useEffect(() => {
    if (!step) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') stop();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [step, stop]);

  useLayoutEffect(() => {
    const height = cardRef.current?.offsetHeight;
    if (height && height !== cardHeight) setCardHeight(height);
  }, [cardHeight, step, target, pathname]);

  if (!step) return null;

  const isLast = tour.stepIndex === tour.total - 1;
  const wrongPage = step.page !== undefined && !isOnPage(step.page, pathname);
  const viewport: Size = { width: window.innerWidth, height: window.innerHeight };
  const position = popoverPosition(target, viewport, { width: Math.min(POPOVER_WIDTH, viewport.width - 32), height: cardHeight });
  const spot = target ? spotlightBox(target) : null;

  return createPortal(
    <div data-tour-overlay="" className="pointer-events-none fixed inset-0 z-[80]">
      {spot ? (
        <div
          aria-hidden
          className="absolute rounded-xl ring-4 ring-accent transition-all duration-200 motion-reduce:transition-none"
          style={{ top: spot.top, left: spot.left, width: spot.width, height: spot.height, boxShadow: '0 0 0 9999px rgb(var(--md-scrim) / 0.45)' }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-scrim/30" />
      )}
      <div
        ref={cardRef}
        role="dialog"
        aria-label="Hướng dẫn sử dụng"
        className="pointer-events-auto absolute flex flex-col gap-3 rounded-2xl border border-outline-variant bg-surface p-4 text-on-surface shadow-lg"
        style={{ top: position.top, left: position.left, width: Math.min(POPOVER_WIDTH, viewport.width - 32) }}
      >
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-tone-blue-bg px-2 py-0.5 text-xs font-bold text-tone-blue-fg">
            Bước {tour.stepIndex + 1}/{tour.total}
          </span>
          <span className="flex-1" />
          <button type="button" aria-label="Tắt hướng dẫn" onClick={stop} className="inline-flex size-8 items-center justify-center rounded-full text-on-surface-variant hover:bg-hover">
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>
        <h2 className="text-base font-bold">{step.title}</h2>
        <p className="text-sm text-on-surface-variant">{step.body}</p>
        {wrongPage && step.page ? (
          <p className="rounded-lg bg-tone-amber-bg px-3 py-2 text-xs text-on-surface">
            Bước này nằm ở {PAGE_LABEL[step.page]}.{' '}
            {step.page === TourPage.ContentEditor ? 'Hãy mở một nội dung để tiếp tục.' : null}
          </p>
        ) : null}
        {!wrongPage && !target ? <p className="text-xs text-on-surface-variant">Đang chờ phần này hiện ra trên trang…</p> : null}
        <div className="flex flex-wrap items-center gap-2">
          {tour.stepIndex > 0 ? (
            <Button variant={ButtonVariant.Text} className="h-9 px-3" onClick={tour.back}>
              Quay lại
            </Button>
          ) : null}
          <span className="flex-1" />
          {wrongPage ? (
            <Button className="h-9" onClick={() => go(contentListPath(DEFAULT_CONTENT_TYPE))}>
              Mở Thiết lập nội dung
            </Button>
          ) : step.advance === TourAdvance.Next ? (
            <Button className="h-9" onClick={next}>
              {isLast ? 'Hoàn tất' : 'Tiếp'}
            </Button>
          ) : (
            <Button variant={ButtonVariant.Outlined} className="h-9" onClick={next}>
              Bỏ qua bước này
            </Button>
          )}
        </div>
        {!wrongPage && step.advance !== TourAdvance.Next ? (
          <p className="text-xs text-on-surface-variant">Bấm vào phần đang được làm nổi để tiếp tục.</p>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
