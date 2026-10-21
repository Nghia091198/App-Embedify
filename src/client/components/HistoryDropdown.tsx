import { useCallback, useEffect, useRef, useState } from 'react';
import { History } from 'lucide-react';
import { HistoryActivityRow } from '@/client/components/HistoryActivityRow';
import type { WidgetBlockHistoryItem } from '@/shared/types/widget';
import { useInfiniteScroll } from '@/client/hooks/useInfiniteScroll';

interface HistoryDropdownProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onViewAll: () => void;
}

const PAGE_SIZE = 10;

function HistoryDropdownSkeletonRows({ count }: { count: number }) {
  return (
    <ul className="divide-y divide-slate-100" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="px-4 py-3">
          <div className="flex gap-2.5">
            <div className="size-9 shrink-0 animate-pulse rounded-md bg-slate-200" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-3.5 w-[90%] animate-pulse rounded bg-slate-200" />
              <div className="h-3 w-[40%] animate-pulse rounded bg-slate-100" />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function HistoryDropdown({ open, onOpenChange, onViewAll }: HistoryDropdownProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const loadMoreLockRef = useRef(false);

  const [items, setItems] = useState<WidgetBlockHistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPage = useCallback(async (offset: number, append: boolean) => {
    const r = await fetch(
      `/api/admin/block-history?limit=${PAGE_SIZE}&offset=${offset}`,
      { credentials: 'include', cache: 'no-store' },
    );
    if (!r.ok) throw new Error('history_recent_failed');
    const j = (await r.json()) as { items?: WidgetBlockHistoryItem[]; total?: number };
    const list = j.items ?? [];
    setTotal(typeof j.total === 'number' ? j.total : list.length);
    setItems((prev) => (append ? [...prev, ...list] : list));
    setError(null);
    return list.length;
  }, []);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        await fetchPage(0, false);
      } catch {
        if (!cancelled) {
          setError('Không tải được lịch sử.');
          setItems([]);
          setTotal(0);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, fetchPage]);

  const hasMore = items.length < total;

  const loadMore = useCallback(async () => {
    if (loadMoreLockRef.current || loading || loadingMore || !hasMore) return;
    loadMoreLockRef.current = true;
    setLoadingMore(true);
    try {
      const added = await fetchPage(items.length, true);
      if (added === 0) {
        setTotal(items.length);
      }
    } catch {
      setError('Không tải được lịch sử.');
    } finally {
      setLoadingMore(false);
      loadMoreLockRef.current = false;
    }
  }, [fetchPage, hasMore, items.length, loading, loadingMore]);

  const scrollEnabled = open && items.length > 0 && !loading && !loadingMore;
  const sentinelRef = useInfiniteScroll(scrollEnabled, () => void loadMore(), hasMore, scrollRef);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) onOpenChange(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onOpenChange(false);
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onOpenChange]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        className={
          open
            ? 'inline-flex items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 shadow-sm'
            : 'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900'
        }
        aria-expanded={open}
        aria-haspopup="true"
      >
        <History className="size-3.5" aria-hidden />
        Lịch sử
      </button>

      {open ? (
        <div
          className="absolute right-0 top-full z-50 mt-2 w-[min(100vw-2rem,24rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
          role="menu"
        >
          <div className="border-b border-slate-100 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Hoạt động gần đây</p>
          </div>

          <div ref={scrollRef} className="max-h-80 overflow-y-auto overscroll-contain">
            {loading && items.length === 0 ? (
              <HistoryDropdownSkeletonRows count={4} />
            ) : error ? (
              <p className="px-4 py-6 text-center text-sm text-rose-600">{error}</p>
            ) : items.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-slate-500">Chưa có hoạt động gần đây.</p>
            ) : (
              <>
                <ul className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <li key={item.id} className="px-4 py-3">
                      <HistoryActivityRow item={item} compact />
                    </li>
                  ))}
                </ul>
                {loadingMore ? <HistoryDropdownSkeletonRows count={4} /> : null}
                <div ref={sentinelRef} className="h-2 shrink-0" aria-hidden />
              </>
            )}
          </div>

          <div className="border-t border-slate-100 p-2">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onOpenChange(false);
                onViewAll();
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-[#1d9e75] transition-colors hover:bg-emerald-50"
            >
              Xem tất cả lịch sử
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
