import { useEffect, useRef } from 'react';
import { cn } from '@/client/lib/cn';

interface LoadingOverlayProps {
  show: boolean;
}

export function LoadingOverlay({ show }: LoadingOverlayProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (show) {
      el.style.opacity = '1';
      el.style.pointerEvents = 'all';
    } else {
      el.style.opacity = '0';
      el.style.pointerEvents = 'none';
    }
  }, [show]);

  return (
    <div
      ref={ref}
      style={{ opacity: 0, pointerEvents: 'none', transition: 'opacity 0.2s' }}
      className={cn(
        'fixed inset-0 z-[9999] flex items-center justify-center',
        'bg-surface/40 backdrop-blur-[1px]',
      )}
      aria-hidden={!show}
    >
      <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-5 py-3 shadow-lg">
        <div className="flex items-center gap-1.5">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="block size-2 rounded-full bg-primary"
              style={{
                animation: 'wgDotBounce 0.8s ease-in-out infinite',
                animationDelay: `${i * 0.15}s`,
              }}
            />
          ))}
        </div>
        <span className="text-sm font-medium text-on-surface-variant">Đang xử lý…</span>
      </div>
    </div>
  );
}
