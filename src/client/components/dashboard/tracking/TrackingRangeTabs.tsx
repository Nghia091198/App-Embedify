import { cn } from '@/client/lib/cn';
import { trackingRangeLabel } from '@/client/lib/trackingFormat';
import { TRACKING_RANGES, type TrackingRange } from '@/shared/constants/trackingReport';

interface TrackingRangeTabsProps {
  value: TrackingRange;
  onChange: (range: TrackingRange) => void;
}

export function TrackingRangeTabs({ value, onChange }: TrackingRangeTabsProps) {
  return (
    <div role="group" aria-label="Khoảng thời gian báo cáo" className="inline-flex rounded-[24px] border border-outline-variant bg-surface p-1">
      {TRACKING_RANGES.map((range) => {
        const selected = range === value;
        return (
          <button
            key={range}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(range)}
            className={cn(
              'h-10 min-w-10 rounded-[20px] px-4 text-sm font-medium transition-colors',
              selected ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:bg-hover',
            )}
          >
            {trackingRangeLabel(range)}
          </button>
        );
      })}
    </div>
  );
}
