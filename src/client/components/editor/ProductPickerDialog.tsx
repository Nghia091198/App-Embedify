import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { PickerProductRow } from '@/client/components/editor/PickerProductRow';
import { Button, ButtonVariant } from '@/client/components/ui/Button';
import { Icon } from '@/client/components/ui/Icon';
import { Select, SelectVariant, type SelectOption } from '@/client/components/ui/Select';
import { useInfiniteScroll } from '@/client/hooks/useInfiniteScroll';
import { useProductPicker } from '@/client/hooks/useProductPicker';
import { cn } from '@/client/lib/cn';
import { ProductStockFilter } from '@/shared/constants/productStock';
import type { AdminContentListItem } from '@/shared/types/widget';

const SKELETON_ROW_COUNT = 6;

const STOCK_OPTIONS: readonly { value: ProductStockFilter; label: string }[] = [
  { value: ProductStockFilter.All, label: 'Tất cả' },
  { value: ProductStockFilter.InStock, label: 'Còn hàng' },
  { value: ProductStockFilter.OutOfStock, label: 'Hết hàng' },
];

interface ProductPickerDialogProps {
  ordinal: number;
  addedIds: ReadonlySet<string>;
  full: boolean;
  maxProducts: number;
  initialCollectionId?: string;
  notice?: ReactNode;
  onAdd: (item: AdminContentListItem) => void;
  onClose: () => void;
}

export function ProductPickerDialog({
  ordinal,
  addedIds,
  full,
  maxProducts,
  initialCollectionId = '',
  notice,
  onAdd,
  onClose,
}: ProductPickerDialogProps) {
  const picker = useProductPicker({ enabled: true, initialCollectionId });
  const sentinel = useInfiniteScroll(picker.scrollEnabled, picker.loadMore, picker.hasMore);
  const collectionOptions: SelectOption[] = [
    { value: '', label: 'Tất cả' },
    ...picker.collections.map((collection) => ({
      value: collection.id,
      label: collection.title || collection.handle || collection.id,
    })),
  ];
  const showSkeleton = picker.loading && picker.items.length === 0;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return createPortal(
    <div data-picker-backdrop className="fixed inset-0 z-[65] flex items-center justify-center bg-scrim/40 p-3 sm:p-6" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Thêm sản phẩm vào block"
        onClick={(event) => event.stopPropagation()}
        className="wg-fade-in flex h-[min(760px,90vh)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-outline-variant bg-surface text-on-surface shadow-lg"
      >
        <header className="flex items-start gap-3 border-b border-outline-variant px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold">Thêm sản phẩm vào Block {ordinal}</h2>
            <p className={cn('mt-0.5 text-sm', full ? 'font-medium text-warning' : 'text-on-surface-variant')}>
              Đã có {addedIds.size} / {maxProducts} sản phẩm
              {full ? ' · Block đã đủ, xoá bớt để thêm mới' : ''}
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-hover"
          >
            <Icon name="close" className="text-[22px]" />
          </button>
        </header>

        <div className="flex flex-col gap-2.5 border-b border-outline-variant px-5 py-3">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="sm:w-60 sm:shrink-0">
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
            </div>
            <label className="flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-lg border border-outline-variant bg-surface px-3.5 text-on-surface-variant transition-[background-color,box-shadow] duration-200 focus-within:shadow-[0_0_0_2px_rgb(var(--md-primary))] motion-reduce:transition-none">
              <Icon name="search" className="text-[22px]" />
              <input
                type="text"
                value={picker.search}
                onChange={(event) => picker.setSearch(event.target.value)}
                placeholder="Tìm theo tên hoặc SKU…"
                aria-label="Tìm sản phẩm"
                autoComplete="off"
                autoFocus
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
          </div>
          <div role="group" aria-label="Lọc theo tồn kho" className="inline-flex w-fit gap-1 rounded-full bg-subtle p-[3px]">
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
                    active ? 'bg-surface text-primary shadow-card' : 'text-on-surface-variant hover:bg-primary/10 hover:text-on-surface',
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {showSkeleton ? (
            <div aria-hidden>
              {Array.from({ length: SKELETON_ROW_COUNT }, (_, index) => (
                <div key={index} className="flex items-center gap-3 border-b border-outline-variant px-5 py-2.5">
                  <div className="size-11 shrink-0 animate-pulse rounded-lg bg-subtle" />
                  <div className="h-4 w-3/4 animate-pulse rounded bg-subtle" />
                </div>
              ))}
            </div>
          ) : null}

          <ul className="[&>li]:px-5">
            {picker.items.map((item) => (
              <PickerProductRow
                key={item.id}
                item={item}
                added={addedIds.has(item.id)}
                full={full}
                maxProducts={maxProducts}
                onAdd={onAdd}
              />
            ))}
          </ul>

          <div ref={sentinel} className="h-6 shrink-0" />
          {picker.loading && picker.items.length > 0 ? (
            <p className="px-5 pb-3 text-center text-xs text-on-surface-variant">Đang tải thêm…</p>
          ) : null}
          {picker.failed ? (
            <div role="alert" className="flex flex-col items-center gap-2 px-5 py-8 text-center text-sm text-on-surface-variant">
              <p>Không tải được danh sách sản phẩm.</p>
              <Button variant={ButtonVariant.Outlined} onClick={picker.retry}>
                Thử lại
              </Button>
            </div>
          ) : null}
          {!picker.loading && !picker.failed && picker.items.length === 0 ? (
            <p role="status" className="px-5 py-10 text-center text-sm text-on-surface-variant">
              Không có sản phẩm phù hợp.
            </p>
          ) : null}
        </div>

        <footer className="flex items-center justify-end border-t border-outline-variant px-5 py-3">
          <Button onClick={onClose}>Xong</Button>
        </footer>
      </section>
      {notice}
    </div>,
    document.body,
  );
}
