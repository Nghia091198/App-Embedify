import { useCallback, useEffect, useMemo, useRef, type FocusEvent, type PointerEvent } from 'react';
import { advanceAutoScroll, ScrollDirection, type AutoScrollState } from '@/client/utils/autoScroll';

const PX_PER_SECOND = 30;
const EDGE_PAUSE_MS = 2500;
const TOUCH_RESUME_DELAY_MS = 4000;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const MOUSE_POINTER = 'mouse';

const PauseReason = {
  Hover: 'hover',
  Focus: 'focus',
  Touch: 'touch',
} as const;
type PauseReason = (typeof PauseReason)[keyof typeof PauseReason];

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

type PointerHandler = (event: PointerEvent<HTMLElement>) => void;

function isKeyboardFocus(element: HTMLElement): boolean {
  try {
    return element.matches(':focus-visible');
  } catch {
    return true;
  }
}

export interface AutoScrollHandlers {
  onPointerEnter: PointerHandler;
  onPointerLeave: PointerHandler;
  onPointerDown: PointerHandler;
  onPointerUp: PointerHandler;
  onPointerCancel: PointerHandler;
  onFocus: (event: FocusEvent<HTMLElement>) => void;
  onBlur: () => void;
}

export function useAutoScroll<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const pauseReasons = useRef(new Set<PauseReason>());
  const touchResumeTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const element = ref.current;
    if (!element || prefersReducedMotion()) return;

    let frame = 0;
    let lastTime: number | null = null;
    let state: AutoScrollState = {
      position: element.scrollTop,
      direction: ScrollDirection.Down,
      holdUntil: performance.now() + EDGE_PAUSE_MS,
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const elapsedMs = lastTime === null ? 0 : now - lastTime;
      lastTime = now;
      const userMoved = Math.abs(state.position - element.scrollTop) >= 1;
      if (pauseReasons.current.size > 0 || userMoved) {
        state = { ...state, position: element.scrollTop };
        return;
      }
      state = advanceAutoScroll(state, {
        now,
        elapsedMs,
        maxScroll: element.scrollHeight - element.clientHeight,
        pxPerSecond: PX_PER_SECOND,
        edgePauseMs: EDGE_PAUSE_MS,
      });
      element.scrollTop = state.position;
    };

    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(touchResumeTimer.current);
    };
  }, []);

  const pause = useCallback((reason: PauseReason) => {
    pauseReasons.current.add(reason);
  }, []);
  const resume = useCallback((reason: PauseReason) => {
    pauseReasons.current.delete(reason);
  }, []);

  const handlers = useMemo<AutoScrollHandlers>(() => {
    const resumeTouchLater = (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType === MOUSE_POINTER) return;
      window.clearTimeout(touchResumeTimer.current);
      touchResumeTimer.current = window.setTimeout(() => resume(PauseReason.Touch), TOUCH_RESUME_DELAY_MS);
    };
    return {
      onPointerEnter: (event) => {
        if (event.pointerType === MOUSE_POINTER) pause(PauseReason.Hover);
      },
      onPointerLeave: (event) => {
        if (event.pointerType === MOUSE_POINTER) resume(PauseReason.Hover);
      },
      onPointerDown: (event) => {
        if (event.pointerType === MOUSE_POINTER) return;
        window.clearTimeout(touchResumeTimer.current);
        pause(PauseReason.Touch);
      },
      onPointerUp: resumeTouchLater,
      onPointerCancel: resumeTouchLater,
      onFocus: (event) => {
        if (isKeyboardFocus(event.currentTarget)) pause(PauseReason.Focus);
      },
      onBlur: () => resume(PauseReason.Focus),
    };
  }, [pause, resume]);

  return { ref, handlers };
}
