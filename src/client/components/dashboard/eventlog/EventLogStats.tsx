import type { TrackingTotals } from '@/shared/types/trackingReport';

interface EventLogStatsProps {
  total: number;
  counts: TrackingTotals;
}

function StatBox({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl border border-outline-variant bg-surface p-4 shadow-card">
      <span className="text-3xl font-bold text-on-surface">{value}</span>
      <span className="text-sm text-on-surface-variant">{label}</span>
    </div>
  );
}

export function EventLogStats({ total, counts }: EventLogStatsProps) {
  const cart = counts.atc_direct + counts.atc_assisted;
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      <StatBox value={total} label="sự kiện khớp bộ lọc" />
      <StatBox value={counts.clicks} label="lượt bấm xem" />
      <StatBox value={cart} label={`lượt thêm giỏ (${counts.atc_direct} trực tiếp · ${counts.atc_assisted} sau khi bấm)`} />
    </div>
  );
}
