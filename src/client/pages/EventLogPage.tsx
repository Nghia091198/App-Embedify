import { TourTarget } from '@/client/content/onboardingTour';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { contentListPath, DEFAULT_CONTENT_TYPE } from '@/client/app/routes';
import { EventLogFilters } from '@/client/components/dashboard/eventlog/EventLogFilters';
import { EventLogPagination } from '@/client/components/dashboard/eventlog/EventLogPagination';
import { EventLogStats } from '@/client/components/dashboard/eventlog/EventLogStats';
import { EventsDataTable } from '@/client/components/dashboard/tracking/EventsDataTable';
import { PageFrame } from '@/client/components/layout/PageFrame';
import { Button, ButtonVariant } from '@/client/components/ui/Button';
import { Icon } from '@/client/components/ui/Icon';
import { useBlockTarget } from '@/client/hooks/useBlockTarget';
import { useCarriedNavigation } from '@/client/hooks/useCarriedNavigation';
import { useTrackingEventLog } from '@/client/hooks/useTrackingEventLog';
import { TrackingPhase } from '@/client/hooks/useTrackingReport';
import {
  DEFAULT_EVENT_LOG_PARAMS,
  type EventLogParams,
  nextEventLogSearch,
  parseEventLogParams,
} from '@/client/lib/eventLogQuery';
import { trackingEventLogCsvUrl } from '@/client/services/trackingService';
import { TRACKING_EVENT_LOG_PAGE_SIZE } from '@/shared/constants/trackingReport';
import type { TrackingContentOption } from '@/shared/types/trackingReport';

const SKELETON_ROWS = [0, 1, 2, 3, 4, 5] as const;
const CSV_LINK_CLASS =
  'inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-[20px] border border-primary px-4 text-sm font-medium text-primary transition-colors hover:bg-tone-blue-bg';

function hasActiveFilter(params: EventLogParams): boolean {
  return (
    params.kind !== DEFAULT_EVENT_LOG_PARAMS.kind ||
    params.content !== DEFAULT_EVENT_LOG_PARAMS.content ||
    params.q !== DEFAULT_EVENT_LOG_PARAMS.q
  );
}

export function EventLogPage() {
  const { go } = useCarriedNavigation();
  const blockTarget = useBlockTarget();
  const [searchParams, setSearchParams] = useSearchParams();
  const params = useMemo(() => parseEventLogParams(searchParams), [searchParams]);
  const { log, reload } = useTrackingEventLog(params);
  const [filterResetKey, setFilterResetKey] = useState(0);
  const [resetPending, setResetPending] = useState(false);

  useEffect(() => {
    if (!resetPending || params.q !== '') return;
    setResetPending(false);
    setFilterResetKey((key) => key + 1);
  }, [resetPending, params.q]);

  const change = useCallback(
    (partial: Partial<EventLogParams>) => {
      const pageOnly = Object.keys(partial).every((key) => key === 'page');
      setSearchParams((previous) => nextEventLogSearch(previous, partial), { replace: !pageOnly });
    },
    [setSearchParams],
  );

  const clearFilters = useCallback(() => {
    setSearchParams(
      (previous) => nextEventLogSearch(previous, { kind: DEFAULT_EVENT_LOG_PARAMS.kind, content: '', q: '' }),
      { replace: true },
    );
    setResetPending(true);
  }, [setSearchParams]);

  const data = log.phase === TrackingPhase.Ready ? log.data : null;
  const hasRows = data !== null && data.items.length > 0;
  const [knownContents, setKnownContents] = useState<readonly TrackingContentOption[]>([]);
  const freshContents = data ? data.contents : null;
  if (freshContents !== null && freshContents !== knownContents) setKnownContents(freshContents);

  return (
    <PageFrame>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium text-on-surface">Sự kiện chi tiết</h1>
          <p className="mt-1 text-sm text-on-surface-variant">Mọi lượt bấm và thêm giỏ từ block, giờ theo múi giờ shop.</p>
        </div>
        {data && data.total > 0 ? (
          <a data-tour={TourTarget.EventsExport} href={trackingEventLogCsvUrl(params)} download className={CSV_LINK_CLASS}>
            <Icon name="download" className="text-[20px]" />
            Xuất CSV
          </a>
        ) : (
          <button data-tour={TourTarget.EventsExport} type="button" disabled className={`${CSV_LINK_CLASS} cursor-not-allowed opacity-40`}>
            <Icon name="download" className="text-[20px]" />
            Xuất CSV
          </button>
        )}
      </header>

      <div data-tour={TourTarget.EventsFilters}>
        <EventLogFilters key={filterResetKey} params={params} contents={knownContents} onChange={change} />
      </div>

      {log.phase === TrackingPhase.Loading ? (
        <div role="status" aria-label="Đang tải sự kiện" className="flex flex-col gap-2 rounded-xl border border-outline-variant bg-surface p-5 shadow-card">
          {SKELETON_ROWS.map((row) => (
            <div key={row} className="h-12 animate-pulse rounded-lg bg-subtle" />
          ))}
        </div>
      ) : null}

      {log.phase === TrackingPhase.Error ? (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-outline-variant bg-surface px-6 py-12 text-center shadow-card">
          <Icon name="error" className="text-[40px] text-on-surface-variant" />
          <p className="text-sm text-on-surface">Không tải được danh sách sự kiện.</p>
          {log.requestId ? <p className="text-xs text-on-surface-variant">Mã yêu cầu: {log.requestId}</p> : null}
          <Button onClick={reload}>Thử lại</Button>
        </div>
      ) : null}

      {data && !data.tracking_enabled ? (
        <p role="status" className="flex items-center gap-2 rounded-lg bg-subtle px-3 py-3 text-sm text-on-surface-variant">
          <Icon name="info" className="text-[20px]" />
          Báo cáo lượt bấm và thêm giỏ chưa được bật.
        </p>
      ) : null}

      {data && data.tracking_enabled ? (
        <>
          <div data-tour={TourTarget.EventsStats}>
            <EventLogStats total={data.total} counts={data.counts} />
          </div>
          <section data-tour={TourTarget.EventsList} aria-label="Danh sách sự kiện" className="rounded-xl border border-outline-variant bg-surface shadow-card">
            {hasRows ? (
              <>
                <EventsDataTable items={data.items} timeZone={data.time_zone} now={new Date(data.to)} blockTarget={blockTarget} />
                <EventLogPagination
                  page={data.page}
                  pageSize={data.page_size || TRACKING_EVENT_LOG_PAGE_SIZE}
                  total={data.total}
                  itemCount={data.items.length}
                  onChange={(page) => change({ page })}
                />
              </>
            ) : (
              <div role="status" className="flex flex-col items-center gap-3 px-6 py-14 text-center">
                <Icon name="manage_search" className="text-[40px] text-on-surface-variant" />
                <p className="max-w-md text-sm text-on-surface">
                  {data.total > 0
                    ? 'Trang này không có sự kiện nào.'
                    : hasActiveFilter(params)
                      ? 'Không có sự kiện nào khớp bộ lọc.'
                      : 'Chưa có sự kiện nào trong khoảng thời gian này.'}
                </p>
                {data.total > 0 ? (
                  <Button variant={ButtonVariant.Outlined} onClick={() => change({ page: 1 })}>
                    Về trang đầu
                  </Button>
                ) : hasActiveFilter(params) ? (
                  <Button variant={ButtonVariant.Outlined} onClick={clearFilters}>
                    Xoá bộ lọc
                  </Button>
                ) : (
                  <Button onClick={() => go(contentListPath(DEFAULT_CONTENT_TYPE))}>
                    <Icon name="add" className="text-[20px]" />
                    Gắn block
                  </Button>
                )}
              </div>
            )}
          </section>
        </>
      ) : null}
    </PageFrame>
  );
}
