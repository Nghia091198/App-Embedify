import { IconBadge } from '@/client/components/ui/IconBadge';
import { IconTone } from '@/client/components/ui/iconTones';
import { cn } from '@/client/lib/cn';
import { cartRatePercent, cartTotal, deltaPercent, formatDelta, formatRate } from '@/client/lib/trackingFormat';
import { ContentType } from '@/shared/constants/contentType';
import type { TrackingTotals } from '@/shared/types/trackingReport';
import type { DashboardStats } from '@/shared/types/widget';

interface StatCardProps {
  label: string;
  value: string;
  note: string;
  icon: string;
  tone: IconTone;
  delta?: number | null;
}

function StatCard({ label, value, note, icon, tone, delta = null }: StatCardProps) {
  const deltaText = formatDelta(delta);
  return (
    <div className="rounded-xl border border-outline-variant bg-surface p-4 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm text-on-surface-variant">{label}</span>
        <IconBadge icon={icon} tone={tone} />
      </div>
      <p className="mt-1 flex items-baseline gap-2">
        <span className="text-4xl font-bold text-on-surface">{value}</span>
        {deltaText ? (
          <span className={cn('text-sm font-medium', delta !== null && delta < 0 ? 'text-danger' : 'text-tone-green-fg')}>
            {deltaText}
          </span>
        ) : null}
      </p>
      <p className="mt-1 text-xs text-on-surface-variant">{note}</p>
    </div>
  );
}

function contentsNote(stats: DashboardStats | null): string {
  if (!stats) return '';
  const counts = stats.contents_with_blocks;
  const parts = [`${counts[ContentType.Article]} bài viết`, `${counts[ContentType.Page]} trang`];
  if (counts[ContentType.Product] > 0) parts.push(`${counts[ContentType.Product]} sản phẩm`);
  return parts.join(' · ');
}

function contentsTotal(stats: DashboardStats | null): string {
  if (!stats) return '–';
  const counts = stats.contents_with_blocks;
  return String(counts[ContentType.Article] + counts[ContentType.Page] + counts[ContentType.Product]);
}

interface TrackingStatCardsProps {
  totals: TrackingTotals;
  previous: TrackingTotals;
  contentStats: DashboardStats | null;
}

export function TrackingStatCards({ totals, previous, contentStats }: TrackingStatCardsProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Lượt bấm sản phẩm"
        value={String(totals.clicks)}
        delta={deltaPercent(totals.clicks, previous.clicks)}
        note="Mở trang chi tiết từ block"
        icon="ads_click"
        tone={IconTone.Blue}
      />
      <StatCard
        label="Thêm vào giỏ"
        value={String(cartTotal(totals))}
        delta={deltaPercent(cartTotal(totals), cartTotal(previous))}
        note={`${totals.atc_direct} trực tiếp · ${totals.atc_assisted} sau khi bấm`}
        icon="shopping_cart"
        tone={IconTone.Gold}
      />
      <StatCard
        label="Tỷ lệ thêm giỏ / bấm"
        value={formatRate(cartRatePercent(totals))}
        note="Thêm giỏ chia lượt bấm"
        icon="trending_up"
        tone={IconTone.Teal}
      />
      <StatCard
        label="Nội dung có block"
        value={contentsTotal(contentStats)}
        note={contentsNote(contentStats)}
        icon="layers"
        tone={IconTone.Plum}
      />
    </div>
  );
}
