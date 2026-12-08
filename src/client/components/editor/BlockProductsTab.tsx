import { TourTarget } from '@/client/content/onboardingTour';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ProductPickerDialog } from '@/client/components/editor/ProductPickerDialog';
import { UndoSnackbar } from '@/client/components/editor/UndoSnackbar';
import { ListRowThumbnail } from '@/client/components/ListRowThumbnail';
import { Button, ButtonVariant } from '@/client/components/ui/Button';
import { Icon } from '@/client/components/ui/Icon';
import { useVerticalDrag, VerticalDragAttr } from '@/client/hooks/useVerticalDrag';
import type { ProductSuggestions } from '@/client/hooks/useProductSuggestions';
import { cn } from '@/client/lib/cn';
import { StepDirection } from '@/client/lib/outlineModel';
import { SuggestionBasis } from '@/shared/constants/suggestions';
import type { AdminContentListItem, ProductSnapshot } from '@/shared/types/widget';
import './verticalDrag.css';

export const UNDO_SNACKBAR_MS = 6000;

interface BlockProductsTabProps {
  ordinal: number;
  products: ProductSnapshot[];
  maxProducts: number;
  suggestions: ProductSuggestions;
  onAddItem: (item: AdminContentListItem) => void;
  onRemove: (productId: string) => void;
  onReorder: (from: number, to: number) => void;
  readOnly?: boolean;
}

interface LastAdded {
  id: string;
  title: string;
  stamp: number;
}

export function BlockProductsTab({ ordinal, products, maxProducts, suggestions, onAddItem, onRemove, onReorder, readOnly = false }: BlockProductsTabProps) {
  const listRef = useRef<HTMLDivElement>(null);
  useVerticalDrag({ rootRef: listRef, onDrop: (from, to) => (readOnly ? undefined : onReorder(Number(from), Number(to))) });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [lastAdded, setLastAdded] = useState<LastAdded | null>(null);
  const full = products.length >= maxProducts;
  const addBlocked = full || readOnly;
  const addedIds = new Set(products.map((product) => product.id));
  const step = (index: number, direction: StepDirection) =>
    onReorder(index, direction === StepDirection.Up ? index - 1 : index + 1);

  const lastStamp = lastAdded?.stamp ?? null;
  useEffect(() => {
    if (lastStamp === null) return;
    const timer = setTimeout(() => setLastAdded(null), UNDO_SNACKBAR_MS);
    return () => clearTimeout(timer);
  }, [lastStamp]);

  const addItem = (item: AdminContentListItem) => {
    onAddItem(item);
    setLastAdded({ id: item.id, title: item.title, stamp: Date.now() });
  };
  const undo = () => {
    if (lastAdded) onRemove(lastAdded.id);
    setLastAdded(null);
  };
  const closePicker = useCallback(() => setPickerOpen(false), []);
  const undoNotice = lastAdded ? <UndoSnackbar message="Đã thêm" title={lastAdded.title} onUndo={undo} /> : null;

  return (
    <div data-tour={TourTarget.BlockProducts} className="flex flex-col gap-3 lg:min-h-0 lg:flex-1">
      <div ref={listRef} className="flex flex-col gap-3 overflow-x-hidden lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        {products.length === 0 ? (
          <EmptyBlockSuggestions
            ordinal={ordinal}
            suggestions={suggestions}
            full={addBlocked}
            onAddSuggestion={addItem}
            onOpenPicker={() => setPickerOpen(true)}
          />
        ) : (
          <ul aria-label="Sản phẩm trong block" className="flex flex-col">
            {products.map((product, index) => (
              <li
                key={product.id}
                {...{ [VerticalDragAttr.Item]: String(index), [VerticalDragAttr.Target]: String(index) }}
                className="vd-row flex items-center gap-1 border-b border-outline-variant py-1.5 last:border-b-0"
              >
                <span
                  {...{ [VerticalDragAttr.Handle]: '' }}
                  aria-hidden
                  className="vd-handle inline-flex h-10 w-8 shrink-0 items-center justify-center text-on-surface-variant"
                >
                  <Icon name="drag_indicator" className="text-[20px]" />
                </span>
                <ListRowThumbnail src={product.featured_image} className="size-11 rounded-md" />
                <div className="min-w-0 flex-1 px-1">
                  <p className="line-clamp-2 text-sm font-medium text-on-surface">{product.title}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-on-surface-variant">
                    {product.formatted_price ? <span>{product.formatted_price}</span> : null}
                    <span
                      className={cn(
                        'rounded-md px-1.5 py-px text-[11px] font-medium',
                        product.available === false
                          ? 'bg-tone-amber-bg text-on-surface'
                          : 'bg-tone-green-bg text-on-surface',
                      )}
                    >
                      {product.available === false ? 'Hết hàng' : 'Còn hàng'}
                    </span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center -space-x-0.5">
                  <IconAction
                    label={`Đưa ${product.title} lên 1 vị trí`}
                    icon="keyboard_arrow_up"
                    disabled={readOnly || index === 0}
                    onClick={() => step(index, StepDirection.Up)}
                  />
                  <IconAction
                    label={`Đưa ${product.title} xuống 1 vị trí`}
                    icon="keyboard_arrow_down"
                    disabled={readOnly || index === products.length - 1}
                    onClick={() => step(index, StepDirection.Down)}
                  />
                  <IconAction label={`Xóa ${product.title} khỏi block`} icon="close" disabled={readOnly} onClick={() => onRemove(product.id)} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Button
        variant={products.length === 0 ? ButtonVariant.Tonal : ButtonVariant.Filled}
        aria-haspopup="dialog"
        aria-expanded={pickerOpen}
        disabled={addBlocked}
        onClick={() => setPickerOpen(true)}
        title={readOnly ? 'Đang ở chế độ chỉ xem' : full ? 'Block đã đủ số sản phẩm tối đa' : undefined}
      >
        <Icon name="add" className="text-[20px]" />
        {products.length === 0 ? 'Tìm sản phẩm khác' : 'Xem thêm sản phẩm'}
      </Button>
      <p className={cn('text-center text-xs', full ? 'text-warning' : 'text-on-surface-variant')}>
        {products.length} / {maxProducts} sản phẩm · Kéo để sắp xếp
      </p>

      {pickerOpen ? (
        <ProductPickerDialog
          ordinal={ordinal}
          addedIds={addedIds}
          full={full}
          maxProducts={maxProducts}
          notice={undoNotice}
          onAdd={addItem}
          onClose={closePicker}
        />
      ) : (
        undoNotice
      )}
    </div>
  );
}

function IconAction({ label, icon, disabled, onClick }: { label: string; icon: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex size-7 items-center justify-center rounded-full text-on-surface-variant hover:bg-hover disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
    >
      <Icon name={icon} className="text-[18px]" />
    </button>
  );
}
const SUGGESTION_SKELETON_COUNT = 3;

const BASIS_TITLE: Record<SuggestionBasis, string> = {
  [SuggestionBasis.Related]: 'Gợi ý theo nội dung bài',
  [SuggestionBasis.Recent]: 'Sản phẩm mới cập nhật',
};

interface EmptyBlockSuggestionsProps {
  ordinal: number;
  onOpenPicker: () => void;
  suggestions: ProductSuggestions;
  full: boolean;
  onAddSuggestion: (item: AdminContentListItem) => void;
}

function EmptyBlockSuggestions({ ordinal, suggestions, full, onAddSuggestion, onOpenPicker }: EmptyBlockSuggestionsProps) {
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        disabled={full}
        onClick={onOpenPicker}
        className="flex flex-col items-center gap-1 rounded-xl border border-dashed border-outline px-3 py-4 text-center text-on-surface-variant transition-colors hover:border-primary hover:bg-hover hover:text-primary disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-outline disabled:hover:bg-transparent disabled:hover:text-on-surface-variant"
      >
        <Icon name="add_box" className="text-[28px]" />
        <span className="text-sm font-medium">Block này chưa có sản phẩm</span>
        <span className="text-xs">Click vào để thêm sản phẩm vào Block {ordinal}</span>
      </button>
      <section aria-label="Gợi ý sản phẩm" className="flex flex-col gap-2">
        {suggestions.basis || suggestions.loading ? (
          <h3 className="text-xs font-medium text-on-surface-variant">
            {BASIS_TITLE[suggestions.basis ?? SuggestionBasis.Related]}
          </h3>
        ) : null}
        {suggestions.loading ? (
          <div className="flex flex-col gap-2">
            {suggestions.analyzing ? (
              <p role="status" className="flex items-center gap-2.5 text-xs text-on-surface-variant">
                <span
                  aria-hidden
                  className="size-4 shrink-0 animate-spin rounded-full border-2 border-outline-variant border-t-primary motion-reduce:animate-none"
                />
                Đang phân tích danh mục sản phẩm lần đầu...
              </p>
            ) : null}
            <div aria-hidden className="flex flex-col gap-2">
              {Array.from({ length: SUGGESTION_SKELETON_COUNT }, (_, index) => (
                <div key={index} className="h-[62px] animate-pulse rounded-xl bg-subtle" />
              ))}
            </div>
          </div>
        ) : suggestions.items.length === 0 ? (
          <div role="status" className="flex flex-col items-start gap-2 rounded-lg bg-subtle px-3 py-3 text-sm text-on-surface-variant">
            <p>{suggestions.failed ? 'Không tải được gợi ý sản phẩm.' : 'Chưa có sản phẩm còn hàng để gợi ý.'}</p>
            {suggestions.failed ? (
              <Button variant={ButtonVariant.Outlined} onClick={suggestions.retry}>
                Thử lại
              </Button>
            ) : null}
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {suggestions.items.map(({ product }) => (
              <li key={product.id} className="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface px-2.5 py-2 shadow-card">
                <ListRowThumbnail src={product.thumbnail} className="size-11 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-medium text-on-surface">{product.title}</p>
                  <p className="flex flex-wrap items-center gap-1.5 text-xs text-on-surface-variant">
                    {product.price ? <span>{product.price}</span> : null}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Thêm ${product.title} vào block`}
                  disabled={full}
                  onClick={() => onAddSuggestion(product)}
                  className="inline-flex h-10 shrink-0 items-center gap-1 rounded-[20px] bg-tone-green-bg px-3 text-sm font-medium text-tone-green-fg hover:opacity-90 disabled:opacity-40"
                >
                  <Icon name="add" className="text-[18px]" />
                  Thêm
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}