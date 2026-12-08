import { TourTarget } from '@/client/content/onboardingTour';
import { Icon } from '@/client/components/ui/Icon';
import { DIRECT_PURCHASE_DISCOUNT_PERCENT } from '@/client/content/recommendedThemes';
import { APP_INFO } from '@/client/lib/appVersion';
import { discountedPrice, formatVnd } from '@/client/utils/themePrice';

export function ThemePrice({ priceVnd }: { priceVnd: number }) {
  return (
    <div
      data-tour={TourTarget.FoxPrice}
      aria-label="Giá theme"
      className="flex flex-col gap-3 rounded-xl border-2 border-primary/40 bg-primary/5 p-4 text-base text-on-surface shadow-card"
    >
      <p>
        Giá hiện tại trên Haravan: <strong className="text-xl font-bold">{formatVnd(priceVnd)}</strong>
      </p>
      <p>
        Khi bạn mua trực tiếp và không cần xuất hóa đơn sẽ được giảm ngay{' '}
        <span className="rounded-full bg-tone-green-fg px-2 py-0.5 text-sm font-bold text-on-primary">
          {DIRECT_PURCHASE_DISCOUNT_PERCENT}%
        </span>
        , còn{' '}
        <strong className="text-2xl font-bold text-tone-green-fg">
          {formatVnd(discountedPrice(priceVnd, DIRECT_PURCHASE_DISCOUNT_PERCENT))}
        </strong>
      </p>
      <a
        href={APP_INFO.supportUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-10 items-center gap-1.5 self-start rounded-[20px] bg-tone-green-fg px-4 text-sm font-bold text-on-primary hover:opacity-90"
      >
        Nhắn Zalo để mua
        <Icon name="arrow_outward" className="text-[18px]" />
      </a>
    </div>
  );
}
