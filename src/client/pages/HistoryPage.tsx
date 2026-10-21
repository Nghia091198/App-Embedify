import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, Clock } from 'lucide-react';
import { HistoryTimelineItem } from '@/client/components/HistoryTimelineItem';
import type { WidgetBlockHistoryItem } from '@/shared/types/widget';
import { useSWRResource } from '@/client/hooks/useSWRResource';
import {
  filterHistoryByAction,
  HISTORY_FILTER_LABELS,
  type HistoryActionFilter,
} from '@/client/lib/historyTimelineStyle';
import { cn } from '@/client/lib/cn';

const PAGE_SIZE = 30;

const HISTORY_CONTENT_MAX = 'max-w-6xl';

const FILTER_KEYS: HistoryActionFilter[] = ['all', 'added', 'removed', 'updated'];

interface HistoryPageProps {
  onBack: () => void;
}

export function HistoryPage({ onBack }: HistoryPageProps) {
  const hasLoadedMoreRef = useRef(false);
  const [items, setItems] = useState<WidgetBlockHistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<HistoryActionFilter>('all');
  const [operatorEmail, setOperatorEmail] = useState<string | null>(null);

  const fetchFirstPage = useCallback(async () => {
    const r = await fetch(`/api/admin/block-history?limit=${PAGE_SIZE}&offset=0`, { credentials: 'include' });
    if (!r.ok) throw new Error('history_first_page_failed');
    return (await r.json()) as {
      items?: WidgetBlockHistoryItem[];
      total?: number;
      operator_email?: string | null;
      shop_email?: string | null;
    };
  }, []);

  const { data: firstPage, loading, error: swrError, revalidate } = useSWRResource<{
    items?: WidgetBlockHistoryItem[];
    total?: number;
    operator_email?: string | null;
    shop_email?: string | null;
  }>({
    key: `history:page:limit:${PAGE_SIZE}:offset:0`,
    fetcher: fetchFirstPage,
    staleTimeMs: 30_000,
    revalidateOnFocus: true,
    enabled: true,
  });

  useEffect(() => {
    if (!firstPage || hasLoadedMoreRef.current) return;
    const list = firstPage.items ?? [];
    const opMail = firstPage.operator_email ?? firstPage.shop_email;
    if (opMail != null && opMail !== '') setOperatorEmail(opMail);
    setItems(list);
    setTotal(firstPage.total ?? list.length);
    setOffset(list.length);
    setError(null);
  }, [firstPage]);

  useEffect(() => {
    if (!swrError) return;
    setError('Không tải được lịch sử.');
    setItems([]);
    setTotal(0);
    setOffset(0);
  }, [swrError]);

  const loadMore = useCallback(async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const r = await fetch(
        `/api/admin/block-history?limit=${PAGE_SIZE}&offset=${offset}`,
        { credentials: 'include' },
      );
      if (!r.ok) throw new Error('history_more_failed');
      const j = (await r.json()) as {
        items?: WidgetBlockHistoryItem[];
        total?: number;
        operator_email?: string | null;
        shop_email?: string | null;
      };
      const list = j.items ?? [];
      const opMail = j.operator_email ?? j.shop_email;
      if (opMail != null && opMail !== '') {
        setOperatorEmail(opMail);
      }
      setTotal(j.total ?? list.length);
      setOffset((prev) => prev + list.length);
      setItems((prev) => [...prev, ...list]);
      hasLoadedMoreRef.current = true;
    } catch {
      setError('Không tải được lịch sử.');
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, offset]);

  useEffect(() => {
    void revalidate({ foreground: items.length === 0, force: false });
  }, [items.length, revalidate]);

  const filteredItems = useMemo(() => filterHistoryByAction(items, filter), [items, filter]);
  const hasMore = items.length < total;

  return (
    <div className="flex h-full flex-col bg-slate-50">
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
        <div className={cn('mx-auto w-full', HISTORY_CONTENT_MAX)}>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#1d9e75] text-white">
                <Clock className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <h2 className="flex flex-wrap items-center gap-2 text-lg font-medium text-slate-900">
                  Lịch sử hoạt động
                  {!loading && !error ? (
                    <span className="inline-flex rounded-full bg-[#e1f5ee] px-2.5 py-0.5 text-xs font-medium text-[#0f6e56]">
                      {total} hoạt động
                    </span>
                  ) : null}
                </h2>
                <p className="mt-0.5 text-[13px] text-slate-500">
                  Nhật ký chỉnh sửa block — bấm từng dòng để xem chi tiết
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-[13px] text-slate-600 hover:bg-slate-50"
            >
              <ChevronLeft className="size-3.5" aria-hidden />
              Quay lại
            </button>
          </div>

          {!loading && !error && items.length > 0 ? (
            <div className="mb-5 flex flex-wrap gap-2">
              {FILTER_KEYS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={cn(
                    'rounded-full border px-3.5 py-1 text-xs transition-colors',
                    filter === f
                      ? 'border-[#9fe1cb] bg-[#e1f5ee] font-medium text-[#0f6e56]'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300',
                  )}
                >
                  {HISTORY_FILTER_LABELS[f]}
                </button>
              ))}
            </div>
          ) : null}

          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex gap-2">
                  <div className="w-10 shrink-0">
                    <div className="mx-auto mt-5 size-2.5 animate-pulse rounded-full bg-slate-200" />
                  </div>
                  <div className="mb-2 h-28 flex-1 animate-pulse rounded-xl bg-slate-100" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-6 py-12 text-center">
              <p className="text-sm font-medium text-rose-800">{error}</p>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <span className="material-symbols-outlined text-[48px] text-slate-300" aria-hidden>
                history
              </span>
              <p className="mt-3 text-base font-medium text-slate-700">Chưa có hoạt động nào</p>
              <p className="mt-1 text-sm text-slate-500">
                Lưu block trên một nội dung để bắt đầu ghi lịch sử.
              </p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
              <p className="text-sm text-slate-600">Không có hoạt động nào trong bộ lọc này.</p>
            </div>
          ) : (
            <div className="flex flex-col">
              {filteredItems.map((item, idx) => (
                <HistoryTimelineItem
                  key={item.id}
                  item={item}
                  isLast={idx === filteredItems.length - 1 && !loadingMore}
                  operatorEmail={operatorEmail}
                />
              ))}
              {loadingMore ? (
                <div className="space-y-3 pt-2" aria-hidden>
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="flex gap-2">
                      <div className="w-10 shrink-0">
                        <div className="mx-auto mt-5 size-2.5 animate-pulse rounded-full bg-slate-200" />
                      </div>
                      <div className="mb-2 h-28 flex-1 animate-pulse rounded-xl bg-slate-100" />
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          )}

          {hasMore && !loading && !loadingMore ? (
            <div className="mt-6">
              <button
                type="button"
                onClick={() => void loadMore()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Tải thêm hoạt động
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
