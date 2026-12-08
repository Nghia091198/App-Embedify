import { useEffect, useState } from 'react';
import { sameBox, type Box } from '@/client/utils/tourPlacement';

const REMEASURE_MS = 300;

export function findTourTarget(target: string): HTMLElement | null {
  const candidates = document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`);
  for (const element of candidates) {
    const rect = element.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return element;
  }
  return null;
}

function boxOf(element: HTMLElement | null): Box | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
}

function isOutOfView(box: Box): boolean {
  return box.top < 0 || box.top + box.height > window.innerHeight;
}

/** Vị trí phần tử đang được hướng dẫn. Đo lại liên tục vì phần tử có thể xuất hiện muộn (tải dữ liệu, đổi trang). */
export function useTourTargetBox(target: string | null): Box | null {
  const [box, setBox] = useState<Box | null>(null);

  useEffect(() => {
    if (!target) {
      setBox(null);
      return;
    }
    let scrolled = false;
    const measure = () => {
      const element = findTourTarget(target);
      const next = boxOf(element);
      if (element && next && !scrolled) {
        scrolled = true;
        if (isOutOfView(next) && typeof element.scrollIntoView === 'function') element.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
      setBox((current) => (sameBox(current, next) ? current : next));
    };
    measure();
    const timer = window.setInterval(measure, REMEASURE_MS);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [target]);

  return box;
}
