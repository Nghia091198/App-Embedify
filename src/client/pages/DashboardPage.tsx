import { TourTarget } from '@/client/content/onboardingTour';
import { useCallback } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import {
  AppRoute,
  carryHaravanSearch,
  contentEditorPath,
  contentListPath,
  DEFAULT_CONTENT_TYPE,
  SettingsSection,
  settingsPath,
} from '@/client/app/routes';
import { AttentionList, QuickActions, RecentActivity } from '@/client/components/dashboard/DashboardPanels';
import { TrackingRangeTabs } from '@/client/components/dashboard/tracking/TrackingRangeTabs';
import { TrackingReport } from '@/client/components/dashboard/tracking/TrackingReport';
import { PageFrame } from '@/client/components/layout/PageFrame';
import { Button } from '@/client/components/ui/Button';
import { Icon } from '@/client/components/ui/Icon';
import { IconMeaning, TONE_BY_MEANING } from '@/client/components/ui/iconTones';
import { useBlockTarget } from '@/client/hooks/useBlockTarget';
import { useCarriedNavigation } from '@/client/hooks/useCarriedNavigation';
import { DashboardPhase, useDashboard } from '@/client/hooks/useDashboard';
import { useTrackingReport } from '@/client/hooks/useTrackingReport';
import { eventLogLinkSearch } from '@/client/lib/eventLogQuery';
import { canOpenContent } from '@/client/lib/historyTree';
import { parseTrackingEventFilter, parseTrackingRange } from '@/client/lib/trackingFormat';
import {
  DEFAULT_TRACKING_EVENT_FILTER,
  DEFAULT_TRACKING_RANGE,
  TRACKING_FILTER_QUERY_KEY,
  TRACKING_RANGE_QUERY_KEY,
} from '@/shared/constants/trackingReport';
import type { DashboardAttentionItem } from '@/shared/types/widget';
const SKELETON_CARDS = [0, 1, 2, 3] as const;

export function DashboardPage() {
  const { go } = useCarriedNavigation();
  const { search: currentSearch } = useLocation();
  const { state, reload } = useDashboard();
  const [searchParams, setSearchParams] = useSearchParams();
  const range = parseTrackingRange(searchParams.get(TRACKING_RANGE_QUERY_KEY));
  const eventFilter = parseTrackingEventFilter(searchParams.get(TRACKING_FILTER_QUERY_KEY));
  const report = useTrackingReport(range, eventFilter);

  const setQueryValue = useCallback(
    (key: string, value: string, defaultValue: string) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          if (value === defaultValue) next.delete(key);
          else next.set(key, value);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const blockTarget = useBlockTarget();
  const allEventsTarget = {
    pathname: AppRoute.DashboardEvents,
    search: eventLogLinkSearch(carryHaravanSearch(currentSearch), { range, kind: eventFilter }),
  };

  const openAttention = (item: DashboardAttentionItem) => {
    if (!canOpenContent(item.content_type, item.content_blog_id)) {
      go(contentListPath(item.content_type));
      return;
    }
    go(
      contentEditorPath({
        type: item.content_type,
        id: item.content_id,
        blogId: item.content_blog_id ?? undefined,
      }),
    );
  };

  const quickActions = [
    {
      icon: 'add_box',
      tone: TONE_BY_MEANING[IconMeaning.Add],
      title: 'Gắn block sản phẩm',
      description: 'Chọn nội dung để bắt đầu',
      onSelect: () => go(contentListPath(DEFAULT_CONTENT_TYPE)),
    },
    {
      icon: 'palette',
      tone: TONE_BY_MEANING[IconMeaning.Appearance],
      title: 'Tuỳ chỉnh giao diện',
      description: 'Màu sắc và nhận diện của cửa hàng',
      onSelect: () => go(settingsPath(SettingsSection.Appearance)),
    },
    {
      icon: 'extension',
      tone: TONE_BY_MEANING[IconMeaning.Theme],
      title: 'Thiết lập theme',
      description: 'Quản lý tích hợp Haravan',
      onSelect: () => go(settingsPath(SettingsSection.Theme)),
    },
  ];

  return (
    <PageFrame>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium text-on-surface">Tổng quan</h1>
          <p className="mt-1 text-sm text-on-surface-variant">Block mang lại bao nhiêu lượt bấm và thêm giỏ trên website.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div data-tour={TourTarget.DashRange}>
            <TrackingRangeTabs
              value={range}
              onChange={(next) => setQueryValue(TRACKING_RANGE_QUERY_KEY, next, DEFAULT_TRACKING_RANGE)}
            />
          </div>
          <Button data-tour={TourTarget.DashAddBlock} onClick={() => go(contentListPath(DEFAULT_CONTENT_TYPE))}>
            <Icon name="add" className="text-[20px]" />
            Gắn block
          </Button>
        </div>
      </header>

      <div data-tour={TourTarget.DashReport} className="flex flex-col gap-4">
      <TrackingReport
        summary={report.summary}
        events={report.events}
        filter={eventFilter}
        onFilterChange={(next) => setQueryValue(TRACKING_FILTER_QUERY_KEY, next, DEFAULT_TRACKING_EVENT_FILTER)}
        contentStats={state.phase === DashboardPhase.Ready ? state.data.stats : null}
        onRetry={report.reload}
        onAddBlock={() => go(contentListPath(DEFAULT_CONTENT_TYPE))}
        blockTarget={blockTarget}
        allEventsTarget={allEventsTarget}
      />
      </div>

      {state.phase === DashboardPhase.Loading ? (
        <div role="status" aria-label="Đang tải tổng quan" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {SKELETON_CARDS.map((card) => (
            <div key={card} className="h-[132px] animate-pulse rounded-xl bg-subtle" />
          ))}
        </div>
      ) : null}

      {state.phase === DashboardPhase.Error ? (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-outline-variant bg-surface px-6 py-14 text-center shadow-card">
          <Icon name="error" className="text-[40px] text-on-surface-variant" />
          <p className="text-sm text-on-surface">Không tải được tổng quan.</p>
          {state.requestId ? <p className="text-xs text-on-surface-variant">Mã yêu cầu: {state.requestId}</p> : null}
          <Button onClick={reload}>Thử lại</Button>
        </div>
      ) : null}

      {state.phase === DashboardPhase.Ready ? (
        <>
          {state.data.truncated ? (
            <p role="status" className="flex items-center gap-2 rounded-lg bg-tone-amber-bg px-3 py-2 text-sm text-on-surface">
              <Icon name="info" className="text-[20px]" />
              Số liệu chỉ tính trên các block mới nhất vì shop có rất nhiều block.
            </p>
          ) : null}
          <div data-tour={TourTarget.DashAttention} className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <AttentionList items={state.data.attention} onOpen={openAttention} />
            <QuickActions actions={quickActions} />
          </div>
          <div data-tour={TourTarget.DashRecent}>
            <RecentActivity items={state.data.recent} onSeeAll={() => go(AppRoute.History)} />
          </div>
        </>
      ) : null}
    </PageFrame>
  );
}
