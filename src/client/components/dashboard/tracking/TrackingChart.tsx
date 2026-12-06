import { cn } from '@/client/lib/cn';
import { bucketAxisLabel, localTodayKey, shouldShowAxisLabel } from '@/client/lib/trackingFormat';
import { TrackingBucket } from '@/shared/constants/trackingReport';
import type { TrackingBucketItem } from '@/shared/types/trackingReport';

const BAR_AREA_HEIGHT_PX = 168;
const CHART_LABEL_SPACE_PX = 56;

function chartTitle(bucket: TrackingBucket): string {
  switch (bucket) {
    case TrackingBucket.Hour:
      return 'Thêm vào giỏ theo giờ';
    case TrackingBucket.Day:
      return 'Thêm vào giỏ theo ngày';
    case TrackingBucket.Week:
      return 'Thêm vào giỏ theo tuần';
    default: {
      const unhandled: never = bucket;
      return unhandled;
    }
  }
}

interface TrackingChartProps {
  buckets: readonly TrackingBucketItem[];
  bucket: TrackingBucket;
  timeZone: string;
  now: Date;
}

export function TrackingChart({ buckets, bucket, timeZone, now }: TrackingChartProps) {
  const title = chartTitle(bucket);
  const todayKey = localTodayKey(now, timeZone);
  const peak = Math.max(1, ...buckets.map((item) => item.atc_direct + item.atc_assisted));
  const scale = BAR_AREA_HEIGHT_PX / peak;

  return (
    <section aria-label={title} className="rounded-xl border border-outline-variant bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-medium text-on-surface">{title}</h2>
        <ul className="flex flex-wrap items-center gap-4 text-xs text-on-surface-variant">
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-sm bg-tone-green-fg" />
            Trực tiếp từ block
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-sm bg-accent" />
            Sau khi bấm từ block
          </li>
        </ul>
      </div>
      <ol className="mt-4 flex items-end gap-1 border-b border-line" style={{ height: BAR_AREA_HEIGHT_PX + CHART_LABEL_SPACE_PX }}>
        {buckets.map((item, index) => {
          const total = item.atc_direct + item.atc_assisted;
          const label = bucketAxisLabel(item.key, bucket, todayKey);
          return (
            <li
              key={item.key}
              title={`${label}: ${total} thêm giỏ (${item.atc_direct} trực tiếp, ${item.atc_assisted} sau khi bấm)`}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
            >
              {total > 0 ? <span className="mb-1 text-xs font-medium text-on-surface">{total}</span> : null}
              <div className="flex w-full max-w-14 flex-col justify-end overflow-hidden rounded-t-md">
                <div className="bg-accent" style={{ height: item.atc_assisted * scale }} />
                <div className="bg-tone-green-fg" style={{ height: item.atc_direct * scale }} />
              </div>
              <span className={cn('mt-1 h-5 whitespace-nowrap text-xs text-on-surface-variant', !shouldShowAxisLabel(index, buckets.length) && 'invisible')}>
                {label}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
