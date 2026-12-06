import { Link, type To } from 'react-router';
import { EventsDataTable } from '@/client/components/dashboard/tracking/EventsDataTable';
import { Button, ButtonVariant } from '@/client/components/ui/Button';
import { TrackingPhase, type TrackingSlice } from '@/client/hooks/useTrackingReport';
import { cn } from '@/client/lib/cn';
import { eventFilterLabel } from '@/client/lib/trackingFormat';
import { TRACKING_EVENT_FILTERS, type TrackingEventFilter } from '@/shared/constants/trackingReport';
import type { TrackingEventItem, TrackingEventsResponse } from '@/shared/types/trackingReport';

const SKELETON_ROWS = [0, 1, 2, 3, 4] as const;

interface TrackingEventsTableProps {
  events: TrackingSlice<TrackingEventsResponse>;
  filter: TrackingEventFilter;
  onFilterChange: (filter: TrackingEventFilter) => void;
  onRetry: () => void;
  now: Date;
  blockTarget: (item: TrackingEventItem) => To | null;
  allEventsTarget: To;
}

export function TrackingEventsTable({ events, filter, onFilterChange, onRetry, now, blockTarget, allEventsTarget }: TrackingEventsTableProps) {
  return (
    <section aria-label="Sự kiện gần nhất" className="rounded-xl border border-outline-variant bg-surface shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3 p-5">
        <div>
          <h2 className="text-lg font-medium text-on-surface">Sự kiện gần nhất</h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-on-surface-variant">
            <span aria-hidden className="size-2 rounded-full bg-tone-green-fg" />
            Cập nhật trực tiếp · giờ theo múi giờ shop
          </p>
        </div>
        <div role="group" aria-label="Lọc sự kiện" className="flex flex-wrap gap-2">
          {TRACKING_EVENT_FILTERS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === filter}
              onClick={() => onFilterChange(option)}
              className={cn(
                'h-10 rounded-[20px] border px-4 text-sm font-medium',
                option === filter
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-outline-variant text-on-surface-variant hover:bg-hover',
              )}
            >
              {eventFilterLabel(option)}
            </button>
          ))}
        </div>
      </div>

      {events.phase === TrackingPhase.Loading ? (
        <div role="status" aria-label="Đang tải sự kiện" className="flex flex-col gap-2 px-5 pb-5">
          {SKELETON_ROWS.map((row) => (
            <div key={row} className="h-12 animate-pulse rounded-lg bg-subtle" />
          ))}
        </div>
      ) : null}

      {events.phase === TrackingPhase.Error ? (
        <div role="alert" className="flex flex-col items-center gap-2 px-5 pb-8 text-center">
          <p className="text-sm text-on-surface">Không tải được sự kiện.</p>
          {events.requestId ? <p className="text-xs text-on-surface-variant">Mã yêu cầu: {events.requestId}</p> : null}
          <Button variant={ButtonVariant.Outlined} onClick={onRetry}>
            Thử lại
          </Button>
        </div>
      ) : null}

      {events.phase === TrackingPhase.Ready && events.data.items.length === 0 ? (
        <p role="status" className="px-5 pb-8 text-center text-sm text-on-surface-variant">
          Chưa có sự kiện nào trong mục này.
        </p>
      ) : null}

      {events.phase === TrackingPhase.Ready && events.data.items.length > 0 ? (
        <EventsDataTable items={events.data.items} timeZone={events.data.time_zone} now={now} blockTarget={blockTarget} />
      ) : null}

      <div className="border-t border-line px-5 py-3">
        <Link to={allEventsTarget} className="inline-flex h-10 items-center text-sm font-medium text-primary underline underline-offset-2">
          Xem tất cả sự kiện
        </Link>
      </div>
    </section>
  );
}
