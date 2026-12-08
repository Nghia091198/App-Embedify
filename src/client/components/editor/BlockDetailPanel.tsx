import { useId, useState } from 'react';
import { BlockCollectionsTab } from '@/client/components/editor/BlockCollectionsTab';
import { BlockDisplayTab } from '@/client/components/editor/BlockDisplayTab';
import { BlockProductsTab } from '@/client/components/editor/BlockProductsTab';
import { Icon } from '@/client/components/ui/Icon';
import { useProductCollections } from '@/client/hooks/useProductCollections';
import type { ProductSuggestions } from '@/client/hooks/useProductSuggestions';
import { cn } from '@/client/lib/cn';
import { positionLabel } from '@/client/lib/outlineModel';
import type { PositionOption } from '@/client/lib/positionParser';
import type { AdminContentListItem, WidgetBlockRow } from '@/shared/types/widget';

const ProductSourceTab = {
  Products: 'products',
  Collections: 'collections',
} as const;

type ProductSourceTab = (typeof ProductSourceTab)[keyof typeof ProductSourceTab];

interface BlockDetailPanelProps {
  block: WidgetBlockRow | null;
  ordinal: number;
  positionOptions: PositionOption[];
  maxProducts: number;
  suggestions: ProductSuggestions;
  onChange: (next: WidgetBlockRow) => void;
  onDelete: () => void;
  onRemoveProduct: (productId: string) => void;
  onReorderProducts: (from: number, to: number) => void;
  onAddItem: (item: AdminContentListItem) => void;
  readOnly?: boolean;
}

export function BlockDetailPanel({
  block,
  ordinal,
  positionOptions,
  maxProducts,
  suggestions,
  onChange,
  onDelete,
  onRemoveProduct,
  onReorderProducts,
  onAddItem,
  readOnly = false,
}: BlockDetailPanelProps) {
  const [configOpen, setConfigOpen] = useState(false);
  const [sourceTab, setSourceTab] = useState<ProductSourceTab>(ProductSourceTab.Products);
  const groups = useProductCollections();
  const idBase = useId();

  if (!block) {
    return (
      <aside
        id="block-config-panel"
        aria-label="Chi tiết block"
        className="border-t border-outline-variant bg-surface px-4 py-6 lg:overflow-y-auto lg:border-l lg:border-t-0"
      >
        <p className="text-sm text-on-surface-variant">Chưa có block. Bấm “Thêm block” ở phía trên để bắt đầu.</p>
      </aside>
    );
  }

  const tabId = (value: ProductSourceTab) => `${idBase}-tab-${value}`;
  const panelId = `${idBase}-panel`;
  const tabs = [
    { value: ProductSourceTab.Products, label: 'Sản phẩm', icon: 'inventory_2', count: block.product_ids.length },
    {
      value: ProductSourceTab.Collections,
      label: 'Nhóm sản phẩm',
      icon: 'folder',
      count: groups.loading ? null : groups.collections.length,
    },
  ];
  const configLabel = `Cấu hình block ${ordinal}`;

  return (
    <aside
      id="block-config-panel"
      aria-label="Chi tiết block"
      className="flex min-h-0 flex-col gap-4 border-t border-outline-variant bg-surface px-4 py-4 lg:overflow-hidden lg:border-l lg:border-t-0"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-base font-medium text-on-surface">Block {ordinal}</h2>
          <p className="text-xs text-on-surface-variant">{positionLabel(block.position)}</p>
        </div>
        <div className="flex shrink-0 items-center">
          <HoverLabelButton
            icon="tune"
            label={configLabel}
            pressed={configOpen}
            onClick={() => setConfigOpen((open) => !open)}
          />
          <HoverLabelButton icon="delete" label="Xóa block" disabled={readOnly} onClick={onDelete} />
        </div>
      </div>

      {readOnly ? <ReadOnlyNote /> : null}

      <label className="flex flex-col gap-1 text-xs font-medium text-on-surface-variant">
        Tiêu đề hiển thị
        <input
          type="text"
          value={block.title ?? ''}
          disabled={readOnly}
          placeholder={`Tiêu đề cho block ${ordinal}`}
          onChange={(event) => onChange({ ...block, title: event.target.value })}
          className="h-10 w-full rounded-full border border-outline bg-surface px-4 text-sm text-on-surface outline-none focus:border-primary focus:ring-1 focus:ring-primary"
        />
      </label>

      {configOpen ? (
        <section aria-label={configLabel} className="flex flex-col gap-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          <div className="flex items-center justify-between gap-2 border-b border-outline-variant pb-2">
            <h3 className="text-sm font-medium text-on-surface">{configLabel}</h3>
            <button
              type="button"
              onClick={() => setConfigOpen(false)}
              className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-primary hover:bg-hover"
            >
              <Icon name="arrow_back" className="text-[16px]" />
              Về sản phẩm
            </button>
          </div>
          <fieldset disabled={readOnly} className="min-w-0 border-0 p-0">
            <BlockDisplayTab block={block} positionOptions={positionOptions} onChange={onChange} />
          </fieldset>
        </section>
      ) : (
        <>
          <div role="tablist" aria-label="Sản phẩm của block" className="grid grid-cols-2 gap-0.5 rounded-2xl bg-subtle p-0.5">
            {tabs.map(({ value, label, icon, count }) => {
              const selected = sourceTab === value;
              return (
                <button
                  key={value}
                  id={tabId(value)}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={panelId}
                  onClick={() => setSourceTab(value)}
                  className={cn(
                    'inline-flex min-h-10 min-w-0 items-center justify-center gap-1 rounded-[14px] px-1.5 text-sm font-medium outline-none transition-all duration-200',
                    'focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none',
                    selected
                      ? 'bg-surface text-primary shadow-card'
                      : 'text-on-surface-variant hover:bg-surface/60 hover:text-on-surface',
                  )}
                >
                  <Icon name={icon} filled={selected} className="shrink-0 text-[17px]" />
                  <span data-tab-label className="truncate">
                    {label}
                  </span>
                  <span
                    data-tab-count
                    className={cn(
                      'inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full px-1 text-[11px] font-bold tabular-nums transition-colors',
                      selected ? 'bg-primary text-on-primary' : 'bg-surface text-on-surface-variant',
                    )}
                  >
                    {count ?? '…'}
                  </span>
                </button>
              );
            })}
          </div>
          <div
            id={panelId}
            role="tabpanel"
            aria-labelledby={tabId(sourceTab)}
            className="overflow-x-hidden lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:overflow-y-auto"
          >
            {sourceTab === ProductSourceTab.Products ? (
              <BlockProductsTab
                key={block.id}
                ordinal={ordinal}
                products={block.products_cache}
                maxProducts={maxProducts}
                suggestions={suggestions}
                onAddItem={onAddItem}
                onRemove={onRemoveProduct}
                onReorder={onReorderProducts}
                readOnly={readOnly}
              />
            ) : (
              <BlockCollectionsTab
                key={block.id}
                ordinal={ordinal}
                groups={groups}
                addedIds={new Set(block.product_ids)}
                full={block.product_ids.length >= maxProducts}
                maxProducts={maxProducts}
                readOnly={readOnly}
                onAdd={onAddItem}
              />
            )}
          </div>
        </>
      )}
    </aside>
  );
}

function ReadOnlyNote() {
  return (
    <p role="note" className="flex items-start gap-2 rounded-lg bg-subtle px-3 py-2.5 text-xs text-on-surface">
      <Icon name="lock" className="mt-px text-[16px]" />
      Đang ở chế độ chỉ xem. Thanh toán để đổi sản phẩm, bố cục hay vị trí block.
    </p>
  );
}

interface HoverLabelButtonProps {
  icon: string;
  label: string;
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
}

function HoverLabelButton({ icon, label, onClick, pressed, disabled = false }: HoverLabelButtonProps) {
  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        disabled={disabled}
        onClick={onClick}
        className={cn(
          'inline-flex size-10 items-center justify-center rounded-full hover:bg-hover disabled:cursor-not-allowed disabled:opacity-40',
          pressed ? 'bg-primary/10 text-primary' : 'text-on-surface-variant',
        )}
      >
        <Icon name={icon} className="text-[22px]" />
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute right-0 top-full z-20 mt-1 whitespace-nowrap rounded-lg bg-on-surface px-2.5 py-1.5 text-xs font-medium text-surface opacity-0 shadow-md transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
      >
        {label}
      </span>
    </span>
  );
}
