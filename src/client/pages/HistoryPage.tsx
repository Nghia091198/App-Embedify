import { TourTarget } from '@/client/content/onboardingTour';
import { useCallback, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import {
  applyHistoryQuery,
  DEFAULT_HISTORY_FILTER,
  hasActiveHistoryFilter,
  isCanonicalHistorySearch,
  parseHistoryQuery,
  type HistoryFilter,
} from '@/client/app/historyQuery';
import { contentEditorPath } from '@/client/app/routes';
import { HistoryFilters } from '@/client/components/history/HistoryFilters';
import { HistoryEmpty, HistoryError, HistorySkeleton } from '@/client/components/history/HistoryFeedback';
import { HistoryTree } from '@/client/components/history/HistoryTree';
import { PageFrame } from '@/client/components/layout/PageFrame';
import { Button, ButtonVariant } from '@/client/components/ui/Button';
import { useCarriedNavigation } from '@/client/hooks/useCarriedNavigation';
import { HistoryMoreState, HistoryPhase, useHistory } from '@/client/hooks/useHistory';
import { useHistoryExpansion } from '@/client/hooks/useHistoryExpansion';
import { buildHistoryTree, type HistoryContentGroup } from '@/client/lib/historyTree';

export function HistoryPage() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { go } = useCarriedNavigation();
  const filter = useMemo(() => parseHistoryQuery(search), [search]);
  const { state, actors, loadMore, reload } = useHistory(filter);
  const expansion = useHistoryExpansion();

  const updateFilter = useCallback(
    (next: HistoryFilter, replace = false) => {
      void navigate({ pathname, search: applyHistoryQuery(search, next) }, { replace });
    },
    [navigate, pathname, search],
  );

  useEffect(() => {
    if (!isCanonicalHistorySearch(search)) updateFilter(parseHistoryQuery(search), true);
  }, [search, updateFilter]);

  const items = state.phase === HistoryPhase.Ready ? state.items : null;
  const days = useMemo(() => (items ? buildHistoryTree(items) : []), [items]);

  const openContent = (group: HistoryContentGroup) => {
    go(contentEditorPath({ type: group.contentType, id: group.contentId, blogId: group.blogId ?? undefined }));
  };

  const filtered = hasActiveHistoryFilter(filter);
  const clearFilters = () => updateFilter(DEFAULT_HISTORY_FILTER);

  return (
    <PageFrame>
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-medium text-on-surface">Lịch sử hoạt động</h1>
            <p className="mt-1 text-sm text-on-surface-variant">Theo dõi thay đổi trên các block sản phẩm.</p>
          </div>
          <Button data-tour={TourTarget.HistoryExpand} variant={ButtonVariant.Outlined} onClick={() => expansion.setAll(!expansion.expandAll)}>
            {expansion.expandAll ? 'Thu gọn tất cả' : 'Mở rộng tất cả'}
          </Button>
        </header>

        <div data-tour={TourTarget.HistoryFilters}>
          <HistoryFilters filter={filter} actors={actors} onChange={updateFilter} />
        </div>

        {state.phase === HistoryPhase.Loading ? <HistorySkeleton /> : null}
        {state.phase === HistoryPhase.Error ? <HistoryError requestId={state.requestId} onRetry={reload} /> : null}
        {state.phase === HistoryPhase.Ready && days.length === 0 ? (
          <HistoryEmpty filtered={filtered} onClearFilters={clearFilters} />
        ) : null}
        {days.length > 0 ? (
          <div data-tour={TourTarget.HistoryTimeline}>
            <HistoryTree days={days} isOpen={expansion.isOpen} onToggle={expansion.toggle} onOpenContent={openContent} />
          </div>
        ) : null}

        {state.phase === HistoryPhase.Ready && state.more === HistoryMoreState.Error ? (
          <p role="alert" className="text-center text-sm text-on-surface-variant">
            Không tải thêm được.{state.moreRequestId ? ` Mã yêu cầu: ${state.moreRequestId}` : ''}
          </p>
        ) : null}
        {state.phase === HistoryPhase.Ready && state.nextCursor ? (
          <div className="flex justify-center">
            <Button variant={ButtonVariant.Outlined} onClick={loadMore} disabled={state.more === HistoryMoreState.Loading}>
              {state.more === HistoryMoreState.Loading ? 'Đang tải…' : 'Tải thêm'}
            </Button>
          </div>
        ) : null}
    </PageFrame>
  );
}
