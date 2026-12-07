import { useState } from 'react';
import { useAutoScroll } from '@/client/hooks/useAutoScroll';
import { cn } from '@/client/lib/cn';
import type { RecommendedTheme } from '@/client/types/content';

const PreviewDevice = {
  Desktop: 'desktop',
  Mobile: 'mobile',
} as const;
type PreviewDevice = (typeof PreviewDevice)[keyof typeof PreviewDevice];

const DEVICE_ORDER: readonly PreviewDevice[] = [PreviewDevice.Desktop, PreviewDevice.Mobile];

const DEVICE_LABELS: Record<PreviewDevice, string> = {
  [PreviewDevice.Desktop]: 'Máy tính',
  [PreviewDevice.Mobile]: 'Điện thoại',
};

const PLACEHOLDER_CELLS = [0, 1, 2, 3] as const;
const BROWSER_DOTS = [0, 1, 2] as const;

interface PreviewShot {
  device: PreviewDevice;
  src: string;
}

function availableShots(theme: RecommendedTheme, failed: ReadonlySet<PreviewDevice>): PreviewShot[] {
  return DEVICE_ORDER.flatMap((device) => {
    const src = theme.preview[device];
    return src && !failed.has(device) ? [{ device, src }] : [];
  });
}

interface ScrollShotProps {
  shot: PreviewShot;
  themeName: string;
  onError: () => void;
}

function ScrollShot({ shot, themeName, onError }: ScrollShotProps) {
  const label = `Giao diện ${themeName} trên ${DEVICE_LABELS[shot.device].toLowerCase()}`;
  const autoScroll = useAutoScroll<HTMLDivElement>();
  return (
    <div
      ref={autoScroll.ref}
      {...autoScroll.handlers}
      role="region"
      aria-label={label}
      tabIndex={0}
      className="h-full overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-2 focus-visible:outline-primary"
    >
      <img key={shot.src} src={shot.src} alt={label} loading="lazy" onError={onError} className="block h-auto w-full" />
    </div>
  );
}

function DesktopFrame(props: ScrollShotProps) {
  return (
    <div data-device={PreviewDevice.Desktop} className="overflow-hidden rounded-lg border border-outline-variant bg-surface shadow-card">
      <div aria-hidden className="flex items-center gap-1.5 border-b border-outline-variant px-3 py-2">
        {BROWSER_DOTS.map((dot) => (
          <span key={dot} className="size-2.5 rounded-full bg-outline-variant" />
        ))}
      </div>
      <div className="h-80 lg:h-96">
        <ScrollShot {...props} />
      </div>
    </div>
  );
}

function MobileFrame(props: ScrollShotProps) {
  return (
    <div data-device={PreviewDevice.Mobile} className="mx-auto w-56 rounded-[2rem] border-[6px] border-sidebar bg-sidebar shadow-card">
      <div className="h-[26rem] overflow-hidden rounded-[1.6rem] bg-surface">
        <ScrollShot {...props} />
      </div>
    </div>
  );
}

function PreviewPlaceholder() {
  return (
    <div aria-hidden className="grid grid-cols-2 gap-3 bg-subtle p-4">
      {PLACEHOLDER_CELLS.map((cell) => (
        <div key={cell} className="min-h-24 rounded-lg bg-surface" />
      ))}
    </div>
  );
}

export function ThemePreview({ theme }: { theme: RecommendedTheme }) {
  const [failed, setFailed] = useState<ReadonlySet<PreviewDevice>>(() => new Set());
  const [selected, setSelected] = useState<PreviewDevice>(PreviewDevice.Desktop);
  const shots = availableShots(theme, failed);
  const active = shots.find((shot) => shot.device === selected) ?? shots[0];

  if (!active) return <PreviewPlaceholder />;

  const markFailed = () => setFailed((previous) => new Set(previous).add(active.device));
  const Frame = active.device === PreviewDevice.Mobile ? MobileFrame : DesktopFrame;

  return (
    <div className="flex flex-col gap-3 bg-subtle p-4">
      {shots.length > 1 ? (
        <div role="tablist" aria-label="Xem giao diện trên" className="inline-flex self-start rounded-full bg-surface p-1 shadow-card">
          {shots.map((shot) => {
            const isActive = shot.device === active.device;
            return (
              <button
                key={shot.device}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setSelected(shot.device)}
                className={cn(
                  'h-8 rounded-full px-3 text-sm font-medium',
                  isActive ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:bg-hover',
                )}
              >
                {DEVICE_LABELS[shot.device]}
              </button>
            );
          })}
        </div>
      ) : null}
      <Frame shot={active} themeName={theme.name} onError={markFailed} />
      <p className="text-center text-xs text-on-surface-variant">Tự cuộn để xem toàn bộ giao diện · rê chuột hoặc chạm vào khung để dừng</p>
    </div>
  );
}
