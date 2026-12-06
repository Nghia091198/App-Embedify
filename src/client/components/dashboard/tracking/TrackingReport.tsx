import type { To } from 'react-router';
import { TrackingChart } from '@/client/components/dashboard/tracking/TrackingChart';
import { TrackingEventsTable } from '@/client/components/dashboard/tracking/TrackingEventsTable';
import { TrackingStatCards } from '@/client/components/dashboard/tracking/TrackingStatCards';
import { TopContentsList, TopProductsList } from '@/client/components/dashboard/tracking/TrackingTopLists';
import { Button, ButtonVariant } from '@/client/components/ui/Button';
import { Icon } from '@/client/components/ui/Icon';
import { TrackingPhase, type TrackingSlice } from '@/client/hooks/useTrackingReport';
import { totalsHaveData } from '@/client/lib/trackingFormat';
import { TrackingEventFilter } from '@/shared/constants/trackingReport';
import type { TrackingEventItem, TrackingEventsResponse, TrackingSummaryResponse } from '@/shared/types/trackingReport';
import type { DashboardStats } from '@/shared/types/widget';

const SKELETON_CARDS = [0, 1, 2, 3] as const;

interface TrackingReportProps {
  summary: TrackingSlice<TrackingSummaryResponse>;
  events: TrackingSlice<TrackingEventsResponse>;
  filter: TrackingEventFilter;
  onFilterChange: (filter: TrackingEventFilter) => void;
  contentStats: DashboardStats | null;
  onRetry: () => void;
  onAddBlock: () => void;
  blockTarget: (item: TrackingEventItem) => To | null;
  allEventsTarget: To;
}

export function TrackingReport({
  summary,
  events,
  filter,
  onFilterChange,
  contentStats,
  onRetry,
  onAddBlock,
  blockTarget,
  allEventsTarget,
}: TrackingReportProps) {
  if (summary.phase === TrackingPhase.Loading) {
    return (
      <div role="status" aria-label="Đang tải báo cáo" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {SKELETON_CARDS.map((card) => (
          <div key={card} className="h-[132px] animate-pulse rounded-xl bg-subtle" />
        ))}
      </div>
    );
  }

  if (summary.phase === TrackingPhase.Error) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-outline-variant bg-surface px-6 py-10 text-center shadow-card">
        <Icon name="error" className="text-[40px] text-on-surface-variant" />
        <p className="text-sm text-on-surface">Không tải được báo cáo.</p>
        {summary.requestId ? <p className="text-xs text-on-surface-variant">Mã yêu cầu: {summary.requestId}</p> : null}
        <Button onClick={onRetry}>Thử lại</Button>
      </div>
    );
  }

  const report = summary.data;
  const now = new Date(report.to);
  if (!report.tracking_enabled) {
    return (
      <p role="status" className="flex items-center gap-2 rounded-lg bg-subtle px-3 py-3 text-sm text-on-surface-variant">
        <Icon name="info" className="text-[20px]" />
        Báo cáo lượt bấm và thêm giỏ chưa được bật.
      </p>
    );
  }

  const noEventsAtAll = events.phase === TrackingPhase.Ready && events.data.items.length === 0 && filter === TrackingEventFilter.All;
  const isEmpty = !totalsHaveData(report.totals) && noEventsAtAll;

  return (
    <>
      <TrackingStatCards totals={report.totals} previous={report.previous} contentStats={contentStats} />
      {isEmpty ? (
        <section
          aria-label="Chưa có dữ liệu"
          className="flex flex-col items-center gap-3 rounded-xl border border-outline-variant bg-surface px-6 py-12 text-center shadow-card"
        >
          <Icon name="ads_click" className="text-[40px] text-on-surface-variant" />
          <p className="max-w-md text-sm text-on-surface">
            Chưa có lượt bấm nào từ block — gắn block vào bài viết có nhiều người đọc.
          </p>
          <Button variant={ButtonVariant.Filled} onClick={onAddBlock}>
            <Icon name="add" className="text-[20px]" />
            Gắn block
          </Button>
        </section>
      ) : (
        <>
          <TrackingChart buckets={report.buckets} bucket={report.bucket} timeZone={report.time_zone} now={now} />
          <TrackingEventsTable events={events} filter={filter} onFilterChange={onFilterChange} onRetry={onRetry} now={now} blockTarget={blockTarget} allEventsTarget={allEventsTarget} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <TopProductsList items={report.top_products} />
            <TopContentsList items={report.top_contents} />
          </div>
        </>
      )}
    </>
  );
}
