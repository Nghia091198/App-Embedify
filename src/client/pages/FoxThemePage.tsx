import { TourTarget } from '@/client/content/onboardingTour';
import { AboutThemeCard } from '@/client/components/about/AboutThemeCard';
import { ThemeSyncPolicy } from '@/client/components/plan/ThemeSyncPolicy';
import { RECOMMENDED_THEMES } from '@/client/content/recommendedThemes';
import { useThemeStatus } from '@/client/hooks/useThemeStatus';
import { APP_INFO } from '@/client/lib/appVersion';
import { PAGE_INSET_CLASS, PAGE_WIDTH_CLASS } from '@/client/lib/pageLayout';

export function FoxThemePage() {
  const themeState = useThemeStatus();
  return (
    <div className={`${PAGE_WIDTH_CLASS} ${PAGE_INSET_CLASS}`}>
      <section aria-label="FOX Theme" className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-medium text-on-surface">FOX Theme</h1>
          <p className="mt-1 text-sm text-on-surface-variant">
            Block đẹp nhất khi dùng chính thẻ sản phẩm của theme (đồng bộ loop): khách không phân biệt được block với
            sản phẩm gốc.
          </p>
        </div>
        <div data-tour={TourTarget.FoxPolicy}>
          <ThemeSyncPolicy action={{ href: APP_INFO.supportUrl, label: 'Nhắn hỗ trợ đồng bộ' }} />
        </div>
        {RECOMMENDED_THEMES.map((theme) => (
          <AboutThemeCard key={theme.name} theme={theme} themeState={themeState} />
        ))}
      </section>
    </div>
  );
}
