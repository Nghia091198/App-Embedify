import { TourTarget } from '@/client/content/onboardingTour';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import {
  applyContentListQuery,
  ContentListParam,
  DEFAULT_CONTENT_LIST_QUERY,
  hasActiveContentListFilter,
  isCanonicalContentListSearch,
  parseContentListQuery,
} from '@/client/app/contentListQuery';
import { contentEditorPath, type ContentEditorState } from '@/client/app/routes';
import { ContentEmptyState, ContentErrorState, ContentTruncatedNotice } from '@/client/components/content/ContentListFeedback';
import { ContentPager } from '@/client/components/content/ContentPager';
import { ContentFilterBar } from '@/client/components/content/ContentFilterBar';
import { ContentTable } from '@/client/components/content/ContentTable';
import { PageFrame } from '@/client/components/layout/PageFrame';
import { ContentTypeTabs } from '@/client/components/content/ContentTypeTabs';
import { ContentListPhase, useContentList } from '@/client/hooks/useContentList';
import { useContentCounts } from '@/client/hooks/useContentCounts';
import { contentListTotal, filterCountsOf } from '@/client/lib/contentCounts';
import { readStoredPageSize, storePageSize } from '@/client/lib/pageSizePreference';
import { useCarriedNavigation } from '@/client/hooks/useCarriedNavigation';
import { useDebouncedValue } from '@/client/hooks/useDebouncedValue';
import { cn } from '@/client/lib/cn';
import { CONTENT_TYPES, contentTypeLabel } from '@/shared/constants/contentType';
import type { ContentBlockStatus } from '@/shared/constants/contentStatus';
import type { AdminContentListQuery, AdminContentRow } from '@/shared/types/adminApi';
import type { WidgetContentType } from '@/shared/types/widget';

const SEARCH_DEBOUNCE_MS = 300;

interface ContentListPageProps {
  contentType: WidgetContentType;
}

export function ContentListPage({ contentType }: ContentListPageProps) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { go } = useCarriedNavigation();
  const query = useMemo(() => parseContentListQuery(search), [search]);
  const { state, reload } = useContentList({ type: contentType, query });
  const contentCounts = useContentCounts();
  const typeCounts = contentCounts
    ? Object.fromEntries(CONTENT_TYPES.map((type) => [type, contentCounts[type].total ?? undefined]))
    : undefined;
  const filterCounts = filterCountsOf(contentCounts?.[contentType]);
  const scrollRef = useRef<HTMLDivElement>(null);

  const [text, setText] = useState(query.q);
  const debouncedText = useDebouncedValue(text, SEARCH_DEBOUNCE_MS);
  const latest = useRef({ query, search, pathname, navigate });

  useEffect(() => {
    latest.current = { query, search, pathname, navigate };
  });

  const updateQuery = useCallback(
    (next: AdminContentListQuery, replace = false) => {
      void navigate({ pathname, search: applyContentListQuery(search, next) }, { replace });
    },
    [navigate, pathname, search],
  );

  useEffect(() => {
    if (!isCanonicalContentListSearch(search)) updateQuery(parseContentListQuery(search), true);
  }, [search, updateQuery]);

  const hasSizeParam = new URLSearchParams(search).has(ContentListParam.Size);
  useEffect(() => {
    if (hasSizeParam) return;
    const stored = readStoredPageSize();
    const current = latest.current;
    if (stored !== current.query.pageSize) {
      void current.navigate(
        { pathname: current.pathname, search: applyContentListQuery(current.search, { ...current.query, pageSize: stored, page: 1 }) },
        { replace: true },
      );
    }
  }, [hasSizeParam]);

  useEffect(() => {
    setText((current) => (current.trim() === query.q ? current : query.q));
  }, [query.q]);

  useEffect(() => {
    const current = latest.current;
    const next = debouncedText.trim();
    if (next === current.query.q) return;
    void current.navigate(
      { pathname: current.pathname, search: applyContentListQuery(current.search, { ...current.query, q: next, page: 1 }) },
      { replace: true },
    );
  }, [debouncedText]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [contentType, query.status, query.page, query.pageSize]);

  const selectStatus = (status: ContentBlockStatus | undefined) => updateQuery({ ...query, status, page: 1 });
  const clearFilters = () => {
    setText('');
    updateQuery({ ...DEFAULT_CONTENT_LIST_QUERY, pageSize: query.pageSize });
  };
  const changePageSize = (pageSize: number) => {
    storePageSize(pageSize);
    updateQuery({ ...query, pageSize, page: 1 });
  };

  const openEditor = (row: AdminContentRow) => {
    const editorState: ContentEditorState = {
      title: row.title,
      handle: row.handle,
      blogHandle: row.blog_handle,
      thumbnail: row.thumbnail ?? null,
    };
    go(contentEditorPath({ type: contentType, id: row.id, blogId: row.blog_id }), { state: editorState });
  };

  const typeLabel = contentTypeLabel(contentType);
  const data = state.phase === ContentListPhase.Ready ? state.data : null;
  const refreshing = state.phase === ContentListPhase.Ready && state.refreshing;
  const listKey = [contentType, query.status ?? '', query.page, query.pageSize].join(':');

  return (
    <PageFrame scrollRef={scrollRef}>
        <header>
          <h1 className="text-2xl font-medium text-on-surface">Nội dung</h1>
          <p className="mt-1 text-sm text-on-surface-variant">Tìm và quản lý vị trí hiển thị sản phẩm trên cửa hàng.</p>
        </header>

        <div data-tour={TourTarget.ContentTypes}>
        <ContentTypeTabs current={contentType} linkSearch={applyContentListQuery(search, { ...query, page: 1 })} counts={typeCounts} />
        </div>

        <section className="rounded-xl border border-outline-variant bg-surface shadow-card">
          <div data-tour={TourTarget.ContentFilters} className="p-4">
            <ContentFilterBar
              search={text}
              onSearchChange={setText}
              status={query.status}
              onStatusChange={selectStatus}
              counts={filterCounts}
            />
          </div>

          {data?.truncated ? <ContentTruncatedNotice status={query.status} scanned={data.scanned} /> : null}

          {state.phase === ContentListPhase.Error ? (
            <ContentErrorState requestId={state.requestId} onRetry={reload} />
          ) : data && data.items.length === 0 ? (
            <ContentEmptyState
              typeLabel={typeLabel}
              filtered={hasActiveContentListFilter(query)}
              beyondFirstPage={query.page > 1}
              onClearFilters={clearFilters}
              onFirstPage={() => updateQuery({ ...query, page: 1 })}
            />
          ) : (
            <div key={listKey} className={cn('wg-fade-in transition-opacity duration-200', refreshing && 'opacity-60')}>
              <ContentTable contentType={contentType} rows={data?.items ?? null} onOpen={openEditor} />
            </div>
          )}

          {data && (data.items.length > 0 || query.page > 1) ? (
            <div data-tour={TourTarget.ContentPaging}>
            <ContentPager
              page={query.page}
              pageSize={query.pageSize}
              itemCount={data.items.length}
              total={contentListTotal({
                page: query.page,
                pageSize: query.pageSize,
                itemCount: data.items.length,
                hasMore: data.has_more,
                searching: query.q !== '',
                counts: filterCounts,
                status: query.status,
              })}
              hasMore={data.has_more}
              onChange={(page) => updateQuery({ ...query, page })}
              onPageSizeChange={changePageSize}
            />
            </div>
          ) : null}
        </section>
    </PageFrame>
  );
}
