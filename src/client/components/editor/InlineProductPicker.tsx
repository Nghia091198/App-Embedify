import { ListRowThumbnail } from '@/client/components/ListRowThumbnail';
import { Button, ButtonVariant } from '@/client/components/ui/Button';
import { Icon } from '@/client/components/ui/Icon';
import { Select, SelectVariant, type SelectOption } from '@/client/components/ui/Select';
import { useInfiniteScroll } from '@/client/hooks/useInfiniteScroll';
import { useProductPicker } from '@/client/hooks/useProductPicker';
import { cn } from '@/client/lib/cn';
import { ProductStockFilter } from '@/shared/constants/productStock';
import type { AdminContentListItem } from '@/shared/types/widget';

const SKELETON_ROW_COUNT = 4;

const STOCK_OPTIONS: readonly { value: ProductStockFilter; label: string }[] = [
  { value: ProductStockFilter.All, label: 'Tất cả' },
  { value: ProductStockFilter.InStock, label: 'Còn hàng' },
  { value: ProductStockFilter.OutOfStock, label: 'Hết hàng' },
];

interface InlineProductPickerProps {
  addedIds: ReadonlySet<string>;
  full: boolean;
  maxProducts: number;
  onAdd: (item: AdminContentListItem) => void;
  onClose: () => void;
}

export function InlineProductPicker({ addedIds, full, maxProducts, onAdd, onClose }: InlineProductPickerProps) {
  const picker = useProductPicker({ enabled: true });
  const sentinel = useInfiniteScroll(picker.scrollEnabled, picker.loadMore, picker.hasMore);
  const collectionOptions: SelectOption[] = [
    { value: '', label: 'Tất cả' },
    ...picker.collections.map((collection) => ({
      value: collection.id,
      label: collection.title || collection.handle || collection.id,
    })),
  ];
  const showSkeleton = picker.loading && picker.items.length === 0;

  return (
    <section aria-label="Thêm sản phẩm vào block" className="wg-fade-in flex flex-col overflow-hidden rounded-2xl border border-outline-variant bg-surface shadow-card">
      <div className="flex items-center gap-2 px-3.5 pb-1 pt-2.5">
        <h3 className="flex-1 text-sm font-medium text-on-surface">Thêm sản phẩm</h3>
        <button
          type="button"
          aria-label="Thu gọn khu thêm sản phẩm"
          onClick={onClose}
          className="inline-flex size-10 items-center justify-center rounded-full text-on-surface-variant hover:bg-hover"
        >
          <Icon name="expand_less" className="text-[24px]" />
        </button>
      </div>

      <div className="flex flex-col gap-2 px-3.5 pb-2.5">
        <Select
          variant={SelectVariant.Chip}
          label="Nhóm"
          value={picker.collectionId}
          options={collectionOptions}
          active={picker.collectionId !== ''}
          disabled={picker.collectionsLoading}
          onChange={picker.setCollectionId}
          fullWidth
        />
        <label className="flex h-10 items-center gap-2.5 rounded-full border border-outline-variant bg-surface px-3.5 text-on-surface-variant transition-[background-color,box-shadow] duration-200 focus-within:shadow-[0_0_0_2px_rgb(var(--md-primary))] motion-reduce:transition-none">
          <Icon name="search" className="text-[22px]" />
          <input
            type="text"
            value={picker.search}
            onChange={(event) => picker.setSearch(event.target.value)}
            placeholder="Tìm theo tên hoặc SKU…"
            aria-label="Tìm sản phẩm"
            autoComplete="off"
            className="h-full min-w-0 flex-1 bg-transparent text-sm text-on-surface outline-none placeholder:text-on-surface-variant"
          />
          {picker.search ? (
            <button
              type="button"
              aria-label="Xoá từ khoá"
              onClick={() => picker.setSearch('')}
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-full hover:bg-hover"
            >
              <Icon name="close" className="text-[18px]" />
            </button>
          ) : null}
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Lọc theo tồn kho" className="inline-flex gap-1 rounded-full bg-subtle p-[3px]">
            {STOCK_OPTIONS.map((option) => {
              const active = picker.stock === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => picker.setStock(option.value)}
                  className={cn(
                    'inline-flex h-8 items-center rounded-full px-3 text-[13px] font-medium outline-none transition-colors duration-150 motion-reduce:transition-none',
                    'focus-visible:ring-2 focus-visible:ring-primary',
                    active
                      ? 'bg-surface text-primary shadow-card'
                      : 'text-on-surface-variant hover:bg-primary/10 hover:text-on-surface',
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

        </div>
      </div>

      <div className="max-h-[340px] min-h-[120px] overflow-y-auto overscroll-contain border-t border-outline-variant bg-surface">
        {showSkeleton ? (
          <div aria-hidden>
            {Array.from({ length: SKELETON_ROW_COUNT }, (_, index) => (
              <div key={index} className="flex items-center gap-3 border-b border-outline-variant px-3.5 py-2.5">
                <div className="size-11 shrink-0 animate-pulse rounded-lg bg-subtle" />
                <div className="h-4 w-3/4 animate-pulse rounded bg-subtle" />
              </div>
            ))}
          </div>
        ) : null}

        <ul>
          {picker.items.map((item) => {
            const added = addedIds.has(item.id);
            const soldOut = item.available === false;
            return (
              <li key={item.id} className="flex items-center gap-3 border-b border-outline-variant px-3.5 py-2">
                <ListRowThumbnail src={item.thumbnail} className="size-11 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-[13px] font-medium leading-snug text-on-surface">{item.title}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-on-surface-variant">
                    {item.price ? <span>{item.price}</span> : null}
                    <span
                      className={cn(
                        'rounded-md px-1.5 py-px text-[11px] font-medium',
                        soldOut ? 'bg-tone-amber-bg text-on-surface' : 'bg-tone-green-bg text-on-surface',
                      )}
                    >
                      {soldOut ? 'Hết hàng' : 'Còn hàng'}
                    </span>
                    {item.published === false ? <span>Đang ẩn</span> : null}
                  </p>
                </div>
                {added ? (
                  <span className="inline-flex h-10 shrink-0 items-center gap-1 px-2 text-[13px] font-medium text-primary">
                    <Icon name="check" className="text-[18px]" />
                    Đã thêm
                  </span>
                ) : (
                  <button
                    type="button"
                    aria-label={`Thêm ${item.title} vào block`}
                    disabled={full}
                    title={full ? `Block đã đủ ${maxProducts} sản phẩm` : undefined}
                    onClick={() => onAdd(item)}
                    className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full bg-tone-green-bg px-3 text-[13px] font-medium text-tone-green-fg hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Icon name="add" className="text-[18px]" />
                    Thêm
                  </button>
                )}
              </li>
            );
          })}
        </ul>

        <div ref={sentinel} className="h-6 shrink-0" />
        {picker.loading && picker.items.length > 0 ? (
          <p className="px-3.5 pb-2 text-center text-xs text-on-surface-variant">Đang tải thêm…</p>
        ) : null}
        {picker.failed ? (
          <div role="alert" className="flex flex-col items-center gap-2 px-3.5 py-6 text-center text-sm text-on-surface-variant">
            <p>Không tải được danh sách sản phẩm.</p>
            <Button variant={ButtonVariant.Outlined} onClick={picker.retry}>
              Thử lại
            </Button>
          </div>
        ) : null}
        {!picker.loading && !picker.failed && picker.items.length === 0 ? (
          <p role="status" className="px-3.5 py-8 text-center text-sm text-on-surface-variant">
            Không có sản phẩm phù hợp.
          </p>
        ) : null}
      </div>

      {full ? (
        <p className="border-t border-outline-variant bg-tone-amber-bg px-3.5 py-2 text-xs font-medium text-on-surface">
          Block đã đủ {maxProducts} sản phẩm. Xoá bớt để thêm mới.
        </p>
      ) : null}
    </section>
  );
}
