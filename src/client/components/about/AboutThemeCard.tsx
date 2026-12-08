import { TourTarget } from '@/client/content/onboardingTour';
import { ThemePreview } from '@/client/components/about/ThemePreview';
import { ThemePrice } from '@/client/components/about/ThemePrice';
import { Icon } from '@/client/components/ui/Icon';
import type { ThemeStatusState } from '@/client/hooks/useThemeStatus';
import { cn } from '@/client/lib/cn';
import { isThemeInUse, themeKey } from '@/client/lib/themeMatch';
import type { RecommendedTheme } from '@/client/types/content';

interface ThemeUsage {
  using: boolean;
  text: string;
}

function themeUsage(theme: RecommendedTheme, state: ThemeStatusState): ThemeUsage {
  const key = themeKey(theme.name);
  if (state.loading) return { using: false, text: 'đang kiểm tra theme của website…' };
  const declaration = state.status?.declaration ?? null;
  if (declaration && isThemeInUse(theme, declaration.family)) {
    const version = declaration.version ? ` · phiên bản ${declaration.version}` : '';
    return { using: true, text: `đang dùng ${key}${version}` };
  }
  if (declaration) return { using: false, text: `chưa dùng ${key} (đang dùng theme khác)` };
  return { using: false, text: `chưa dùng ${key} (chưa nhận diện được theme của website)` };
}

interface AboutThemeCardProps {
  theme: RecommendedTheme;
  themeState: ThemeStatusState;
}

export function AboutThemeCard({ theme, themeState }: AboutThemeCardProps) {
  const usage = themeUsage(theme, themeState);
  return (
    <article
      data-tour={TourTarget.FoxThemeCard}
      aria-label={theme.name}
      className="grid grid-cols-1 overflow-hidden rounded-2xl border-2 border-sidebar bg-surface md:grid-cols-2"
    >
      <ThemePreview theme={theme} />
      <div className="flex flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-xl font-medium text-on-surface">{theme.name}</h3>
          <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-sidebar">Đồng bộ tự động</span>
        </div>
        <p className="text-sm text-on-surface-variant">{theme.description}</p>
        <ul className="flex flex-col gap-1.5">
          {theme.points.map((point) => (
            <li key={point} className="flex items-start gap-2 text-sm text-on-surface">
              <Icon name="check" className="mt-0.5 text-[18px] text-tone-green-fg" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
        <p role="status" className="flex items-center gap-2 rounded-lg bg-hover px-3 py-2 text-sm text-on-surface">
          <span aria-hidden className={cn('size-2 shrink-0 rounded-full', usage.using ? 'bg-tone-green-fg' : 'bg-outline')} />
          <span>
            Website của bạn: <strong className="font-bold">{usage.text}</strong>
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={theme.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-1.5 rounded-[20px] bg-primary px-4 text-sm font-medium text-on-primary hover:opacity-90"
          >
            Xem {theme.name} trên Haravan
            <Icon name="arrow_outward" className="text-[18px]" />
          </a>
          <span className="break-all text-sm text-on-surface-variant">{theme.url}</span>
        </div>
        {theme.priceVnd ? <ThemePrice priceVnd={theme.priceVnd} /> : null}
      </div>
    </article>
  );
}
