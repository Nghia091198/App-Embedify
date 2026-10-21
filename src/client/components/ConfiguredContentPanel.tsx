import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import type { AdminConfiguredContentItem } from '@/server/lib/hydrateConfiguredContentList';
import type { AdminContentListItem, WidgetContentType } from '@/shared/types/widget';
import { ListRowThumbnail } from '@/client/components/ListRowThumbnail';
import { cn } from '@/client/lib/cn';
import { useInfiniteScroll } from '@/client/hooks/useInfiniteScroll';

const PAGE_SIZE = 20;

interface ConfiguredContentPanelProps {
  contentType: WidgetContentType;
  selectedId: string | null;
  onSelect: (item: AdminContentListItem) => void;
  onClose: () => void;
  /** Gọi sau khi lưu/xóa block — panel có thể cần ẩn nếu hết mục. */
  refreshToken?: number;
  onEmpty?: () => void;
}

function ListSkeletonRows({ count }: { count: number }) {
  return (
    <div className="space-y-2 px-3 py-2" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-3 border-b border-slate-200 px-3 py-2.5">
          <div className="size-12 shrink-0 rounded-md bg-slate-200" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-4 w-[85%] rounded bg-slate-200" />
            <div className="h-3 w-[40%] rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ConfiguredContentPanel({
  contentType,
  selectedId,
  onSelect,
  onClose,
  refreshToken = 0,
  onEmpty,
}: ConfiguredContentPanelProps) {
  const [items, setItems] = useState<AdminConfiguredContentItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);

  useLayoutEffect(() => {
    setPage(1);
    setItems([]);
    setHasMore(true);
    setTotal(0);
  }, [contentType, refreshToken]);

  const fetchPage = useCallback(
    async (pageNum: number, replace: boolean) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({
          type: contentType,
          page: String(pageNum),
          page_size: String(PAGE_SIZE),
        });
        const r = await fetch(`/api/admin/contents-with-blocks?${qs}`, {
          credentials: 'include',
          cache: 'no-store',
        });
        if (!r.ok) throw new Error('configured_list_failed');
        const j = (await r.json()) as {
          items?: AdminConfiguredContentItem[];
          has_more?: boolean;
          total?: number;
        };
        const list = j.items ?? [];
        setItems((prev) => (replace ? list : [...prev, ...list]));
        setHasMore(Boolean(j.has_more));
        setTotal(typeof j.total === 'number' ? j.total : list.length);
        if (pageNum === 1 && list.length === 0) onEmpty?.();
      } catch {
        if (replace) {
          setItems([]);
          setHasMore(false);
          setTotal(0);
          onEmpty?.();
        }
      } finally {
        setLoading(false);
      }
    },
    [contentType, onEmpty],
  );

  useEffect(() => {
    void fetchPage(1, true);
  }, [contentType, refreshToken, fetchPage]);

  useEffect(() => {
    if (page <= 1) return;
    void fetchPage(page, false);
  }, [page, fetchPage]);

  const infiniteScrollEnabled = items.length > 0 && !loading;
  const sentinel = useInfiniteScroll(infiniteScrollEnabled, () => {
    if (!loading && hasMore) setPage((p) => p + 1);
  }, hasMore);

  const showInitialSkeleton = loading && items.length === 0;
  const showLoadMoreBar = loading && items.length > 0;

  return (
    <div className="flex h-full min-h-0 flex-col border-r border-slate-200 bg-slate-50">
      <div className="shrink-0 border-b border-slate-200 p-3">
        <button
          type="button"
          onClick={onClose}
          className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-[#1d9e75] hover:text-emerald-700"
        >
          <ChevronLeft className="size-3.5" aria-hidden />
          Danh sách đầy đủ
        </button>
        <h3 className="text-sm font-bold text-slate-900">Đã thiết lập block</h3>
        <p className="mt-0.5 text-xs text-slate-500">
          {total > 0 ? `${total} nội dung` : 'Nội dung có block widget trong app'}
        </p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-scroll overscroll-contain [scrollbar-gutter:stable]">
        {showInitialSkeleton ? <ListSkeletonRows count={8} /> : null}
        {items.map((it) => (
          <button
            key={`${contentType}-${it.id}-${it.blog_id ?? ''}`}
            type="button"
            onClick={() => onSelect(it)}
            className={cn(
              'flex w-full items-center gap-3 border-b border-slate-200 px-3 py-2.5 text-left transition-colors',
              selectedId === it.id
                ? 'bg-emerald-50 shadow-[inset_4px_0_0_0_#1d9e75]'
                : 'hover:bg-slate-100',
            )}
          >
            <ListRowThumbnail src={it.thumbnail} />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-slate-900 line-clamp-2">{it.title}</div>
              <p className="mt-0.5 text-xs text-slate-500">
                {it.block_count} block{it.block_count > 1 ? '' : ''}
              </p>
            </div>
          </button>
        ))}
        <div ref={sentinel} className="h-8 shrink-0" />
        {showLoadMoreBar ? (
          <div className="sticky bottom-0 flex items-center justify-center gap-2 border-t border-slate-200 bg-slate-50/95 px-3 py-2 backdrop-blur-sm">
            <span className="inline-block size-4 animate-spin rounded-full border-2 border-[#1d9e75] border-t-transparent" />
            <span className="text-xs font-medium text-slate-600">Đang tải thêm…</span>
          </div>
        ) : null}
        {!loading && items.length === 0 ? (
          <p className="px-3 py-4 text-center text-sm text-slate-500">Chưa có nội dung nào thiết lập block.</p>
        ) : null}
      </div>
    </div>
  );
}
