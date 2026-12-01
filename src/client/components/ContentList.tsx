import { Search } from 'lucide-react';
import type { AdminContentListItem, WidgetContentType } from '@/shared/types/widget';
import { CONTENT_TYPES, ContentType, contentTypeLabel } from '@/shared/constants/contentType';
import { ListRowThumbnail } from '@/client/components/ListRowThumbnail';
import { cn } from '@/client/lib/cn';
import { useInfiniteScroll } from '@/client/hooks/useInfiniteScroll';

interface ContentListProps {
  contentType: WidgetContentType;
  onContentTypeChange: (t: WidgetContentType) => void;
  search: string;
  onSearchChange: (q: string) => void;
  items: AdminContentListItem[];
  loading: boolean;
  hasMore: boolean;
  /** false trong lúc tải trang 1 hoặc chưa có mục — tránh sentinel kích hoạt load-more sớm (đóng `listLoading` stale trong closure). */
  infiniteScrollEnabled: boolean;
  onLoadMore: () => void;
  onSelect: (item: AdminContentListItem) => void;
  /** Chỉ hiện khi org có ≥1 content (loại hiện tại) đã lưu block trong DB. */
  showConfiguredLink?: boolean;
  onViewAllConfigured?: () => void;
}

/** Danh sách nội dung dạng bảng: lọc loại / tìm kiếm trên 1 hàng, mỗi dòng có trạng thái block + nút soạn. */
export function ContentList({
  contentType,
  onContentTypeChange,
  search,
  onSearchChange,
  items,
  loading,
  hasMore,
  infiniteScrollEnabled,
  onLoadMore,
  onSelect,
  showConfiguredLink = false,
  onViewAllConfigured,
}: ContentListProps) {
  const sentinel = useInfiniteScroll(infiniteScrollEnabled, onLoadMore, hasMore);
  const showInitialSkeleton = loading && items.length === 0;
  const showLoadMoreBar = loading && items.length > 0;
  const isProduct = contentType === ContentType.Product;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-3">
        <div role="group" aria-label="Loại nội dung" className="inline-flex gap-0.5 rounded-lg bg-slate-100 p-1">
          {CONTENT_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={t === contentType}
              onClick={() => onContentTypeChange(t)}
              className={cn(
                'min-h-9 rounded-md px-3.5 text-sm',
                t === contentType ? 'bg-white font-semibold text-slate-900 shadow-sm' : 'font-medium text-slate-600 hover:text-slate-900',
              )}
            >
              {contentTypeLabel(t)}
            </button>
          ))}
        </div>
        <label className="relative min-w-[200px] flex-1">
          <span className="sr-only">Tìm theo tiêu đề</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm theo tiêu đề…"
            className="min-h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand"
          />
        </label>
        {showConfiguredLink && onViewAllConfigured ? (
          <button
            type="button"
            onClick={onViewAllConfigured}
            className="min-h-10 rounded-lg border border-brand-line bg-brand-soft px-3.5 text-sm font-semibold text-brand-strong hover:bg-emerald-100"
          >
            Đã thiết lập
          </button>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-gutter:stable]">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-white text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th scope="col" className="border-b border-slate-200 px-4 py-2.5 font-semibold">
                {contentTypeLabel(contentType)}
              </th>
              <th scope="col" className="w-32 border-b border-slate-200 px-3 py-2.5 font-semibold">
                Block
              </th>
              <th scope="col" className="w-44 border-b border-slate-200 px-4 py-2.5">
                <span className="sr-only">Thao tác</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {showInitialSkeleton ? <SkeletonRows count={8} /> : null}
            {items.map((it) => (
              <tr key={`${contentType}-${it.id}`} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3">
                  <button type="button" onClick={() => onSelect(it)} className="flex w-full items-center gap-3 text-left">
                    <ListRowThumbnail src={it.thumbnail} />
                    <span className="min-w-0">
                      <span className="line-clamp-2 font-semibold text-slate-900">{it.title}</span>
                      {isProduct ? (
                        <span className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          {it.price ? <span>{it.price}</span> : null}
                          <span className={it.published === false ? 'text-slate-500' : 'text-brand-strong'}>
                            {it.published === false ? 'Ẩn' : 'Hiển thị'}
                          </span>
                        </span>
                      ) : null}
                    </span>
                  </button>
                </td>
                <td className="px-3 py-3">
                  <BlockCountBadge count={it.block_count} />
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => onSelect(it)}
                    className={cn(
                      'inline-flex min-h-9 items-center rounded-lg px-3.5 text-[13px] font-semibold',
                      (it.block_count ?? 0) > 0
                        ? 'border border-slate-300 text-slate-700 hover:bg-slate-50'
                        : 'bg-brand-soft text-brand-strong hover:bg-emerald-100',
                    )}
                  >
                    {(it.block_count ?? 0) > 0 ? 'Soạn block' : '+ Gắn sản phẩm'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div ref={sentinel} className="h-8 shrink-0" />
        {showLoadMoreBar ? (
          <div className="sticky bottom-0 flex items-center justify-center gap-2 border-t border-slate-200 bg-white/95 px-3 py-2 backdrop-blur-sm">
            <span className="inline-block size-4 animate-spin rounded-full border-2 border-brand border-t-transparent" />
            <span className="text-xs font-medium text-slate-600">Đang tải thêm…</span>
          </div>
        ) : null}
        {!loading && items.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-slate-500">Không có {contentTypeLabel(contentType).toLowerCase()} nào.</p>
        ) : null}
      </div>
    </div>
  );
}

function BlockCountBadge({ count }: { count: number | undefined }) {
  if (count === undefined) return <span className="text-slate-400">—</span>;
  if (count === 0) {
    return (
      <span className="inline-flex min-h-6 items-center rounded-full bg-slate-100 px-2.5 text-xs font-semibold text-slate-600">
        Chưa có
      </span>
    );
  }
  return (
    <span className="inline-flex min-h-6 items-center rounded-full bg-brand-soft px-2.5 text-xs font-semibold text-brand-strong">
      {count} block
    </span>
  );
}

function SkeletonRows({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <tr key={i} aria-hidden className="border-b border-slate-100">
          <td className="px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="size-12 shrink-0 rounded-md bg-slate-200" />
              <div className="h-4 w-3/4 rounded bg-slate-200" />
            </div>
          </td>
          <td className="px-3 py-3">
            <div className="h-5 w-16 rounded-full bg-slate-100" />
          </td>
          <td className="px-4 py-3" />
        </tr>
      ))}
    </>
  );
}
