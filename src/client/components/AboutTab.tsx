import { AboutPlanCard } from '@/client/components/about/AboutPlanCard';
import { ABOUT_FEATURES } from '@/client/content/aboutFeatures';
import { AboutThemeCard } from '@/client/components/about/AboutThemeCard';
import { BrandMark } from '@/client/components/brand/BrandMark';
import { ThemeSyncPolicy } from '@/client/components/plan/ThemeSyncPolicy';
import { Icon } from '@/client/components/ui/Icon';
import { IconBadge } from '@/client/components/ui/IconBadge';
import { useThemeStatus } from '@/client/hooks/useThemeStatus';
import { APP_INFO } from '@/client/lib/appVersion';
import { cn } from '@/client/lib/cn';
import { PAGE_INSET_CLASS, PAGE_WIDTH_CLASS } from '@/client/lib/pageLayout';
import { usePlan } from '@/client/stores/planStore';
import { RECOMMENDED_THEMES } from '@/client/content/recommendedThemes';
import { WIDGET_DEFAULTS } from '@/shared/constants/widgetDefaults';

const ZALO_DIGITS_LENGTH = 10;

function zaloLabel(url: string): string {
  const digits = url.replace(/\D/g, '');
  if (digits.length !== ZALO_DIGITS_LENGTH) return url;
  return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
}

const INFO_CARD_CLASS = 'flex flex-col gap-2 rounded-xl border border-outline-variant bg-surface p-5 shadow-card';

export function AboutTab() {
  const { plan } = usePlan();
  const themeState = useThemeStatus();
  const supportMailto = `mailto:${APP_INFO.supportEmail}`;

  return (
    <div className={`${PAGE_WIDTH_CLASS} ${PAGE_INSET_CLASS}`}>
      <div className="flex flex-col gap-8">
        <section
          aria-label="Giới thiệu Embedify"
          className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-2xl bg-sidebar p-6 text-on-sidebar-active"
        >
          <BrandMark tileClassName="size-20 rounded-2xl" glyphClassName="size-12" />
          <div className="min-w-0 flex-1 basis-80">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-medium">{WIDGET_DEFAULTS.APP_NAME}</h1>
              <span className="rounded-full bg-sidebar-active px-2.5 py-0.5 text-xs font-medium">v{APP_INFO.version}</span>
            </div>
            <p className="mt-2 text-sm text-on-sidebar">
              Biến bài viết, trang và mô tả sản phẩm thành nơi bán hàng: chèn block sản phẩm vào đúng chỗ khách đang đọc,
              khách bấm xem và thêm giỏ ngay — không cần sửa theme.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={APP_INFO.supportUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center rounded-[20px] bg-accent px-4 text-sm font-bold text-sidebar hover:opacity-90"
            >
              Nhắn hỗ trợ qua Zalo
            </a>
            <a
              href={supportMailto}
              className="inline-flex h-10 items-center rounded-[20px] border border-on-sidebar px-4 text-sm font-medium text-on-sidebar-active hover:bg-sidebar-active"
            >
              Gửi email
            </a>
          </div>
        </section>

        <section aria-label="Embedify làm được gì" className="flex flex-col gap-3">
          <h2 className="text-xl font-medium text-on-surface">Embedify làm được gì</h2>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {ABOUT_FEATURES.map((feature) => (
              <li
                key={feature.title}
                data-highlight={feature.highlight ? 'true' : undefined}
                className={cn(
                  'flex items-start gap-3 rounded-xl border p-4 shadow-card',
                  feature.highlight ? 'border-tone-gold-fg/30 bg-tone-gold-bg' : 'border-outline-variant bg-surface',
                )}
              >
                {feature.highlight ? (
                  <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-sidebar">
                    <Icon name={feature.icon} filled className="text-[22px]" />
                  </span>
                ) : (
                  <IconBadge icon={feature.icon} tone={feature.tone} />
                )}
                <div className="min-w-0">
                  {feature.highlight ? (
                    <span className="mb-1 inline-block rounded-lg bg-accent px-2 py-0.5 text-xs font-bold text-sidebar">Nổi bật</span>
                  ) : null}
                  <h3 className={cn('text-base text-on-surface', feature.highlight ? 'font-bold' : 'font-medium')}>{feature.title}</h3>
                  <p className={cn('mt-1 text-sm', feature.highlight ? 'text-on-surface' : 'text-on-surface-variant')}>{feature.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="Theme" className="flex flex-col gap-3">
          <div>
            <h2 className="text-xl font-medium text-on-surface">Theme</h2>
            <p className="mt-1 text-sm text-on-surface-variant">
              Block đẹp nhất khi dùng chính thẻ sản phẩm của theme (đồng bộ loop): khách không phân biệt được block với
              sản phẩm gốc.
            </p>
          </div>
          {RECOMMENDED_THEMES.map((theme) => (
            <AboutThemeCard key={theme.name} theme={theme} themeState={themeState} />
          ))}
          <ThemeSyncPolicy action={{ href: APP_INFO.supportUrl, label: 'Nhắn hỗ trợ đồng bộ' }} />
        </section>

        <div className={`grid grid-cols-1 gap-4 ${plan?.enforced ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
          {plan?.enforced ? <AboutPlanCard plan={plan} /> : null}

          <section aria-label="Hỗ trợ" className={INFO_CARD_CLASS}>
            <h3 className="text-lg font-medium text-on-surface">Hỗ trợ</h3>
            <p className="text-sm text-on-surface">
              Zalo:{' '}
              <a href={APP_INFO.supportUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">
                {zaloLabel(APP_INFO.supportUrl)}
              </a>
            </p>
            <p className="text-sm text-on-surface">
              Email:{' '}
              <a href={supportMailto} className="font-medium text-primary hover:underline">
                {APP_INFO.supportEmail}
              </a>
            </p>
            <p className="text-sm text-on-surface-variant">Phản hồi trong 24 giờ làm việc.</p>
          </section>

          <section aria-label="Thông tin" className={INFO_CARD_CLASS}>
            <h3 className="text-lg font-medium text-on-surface">Thông tin</h3>
            <dl className="flex flex-col gap-1.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-on-surface-variant">Phiên bản</dt>
                <dd className="font-bold text-on-surface">{APP_INFO.version}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-on-surface-variant">Nền tảng</dt>
                <dd className="font-bold text-on-surface">Haravan</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-on-surface-variant">Giới hạn</dt>
                <dd className="font-bold text-on-surface">
                  {WIDGET_DEFAULTS.MAX_BLOCKS_PER_CONTENT} block · {WIDGET_DEFAULTS.MAX_PRODUCTS_PER_BLOCK} sản phẩm / block
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
