import { useId, useState } from 'react';
import { BlockDisplayTab } from '@/client/components/editor/BlockDisplayTab';
import { BlockProductsTab } from '@/client/components/editor/BlockProductsTab';
import { Icon } from '@/client/components/ui/Icon';
import type { ProductSuggestions } from '@/client/hooks/useProductSuggestions';
import { cn } from '@/client/lib/cn';
import { positionLabel } from '@/client/lib/outlineModel';
import type { PositionOption } from '@/client/lib/positionParser';
import type { AdminContentListItem, WidgetBlockRow } from '@/shared/types/widget';

const DetailTab = {
  Products: 'products',
  Display: 'display',
} as const;

type DetailTab = (typeof DetailTab)[keyof typeof DetailTab];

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
  const [tab, setTab] = useState<DetailTab>(DetailTab.Products);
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

  const tabId = (value: DetailTab) => `${idBase}-tab-${value}`;
  const panelId = `${idBase}-panel`;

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
        <button
          type="button"
          onClick={onDelete}
          disabled={readOnly}
          aria-label="Xóa block"
          title="Xóa block"
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-hover disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Icon name="delete" className="text-[22px]" />
        </button>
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

      <div role="tablist" aria-label="Chi tiết block" className="flex border-b border-outline-variant">
        {[
          { value: DetailTab.Products, label: `Sản phẩm (${block.product_ids.length})` },
          { value: DetailTab.Display, label: 'Hiển thị' },
        ].map(({ value, label }) => {
          const selected = tab === value;
          return (
            <button
              key={value}
              id={tabId(value)}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={panelId}
              onClick={() => setTab(value)}
              className={cn(
                'min-h-12 flex-1 border-b-2 px-3 text-sm font-medium transition-colors',
                selected ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:bg-hover',
              )}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div id={panelId} role="tabpanel" aria-labelledby={tabId(tab)} className="lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:overflow-y-auto">
        {tab === DetailTab.Products ? (
          <BlockProductsTab
            key={block.id}
            products={block.products_cache}
            maxProducts={maxProducts}
            suggestions={suggestions}
            onAddItem={onAddItem}
            onRemove={onRemoveProduct}
            onReorder={onReorderProducts}
            readOnly={readOnly}
          />
        ) : (
          <fieldset disabled={readOnly} className="min-w-0 border-0 p-0">
            <BlockDisplayTab block={block} positionOptions={positionOptions} onChange={onChange} />
          </fieldset>
        )}
      </div>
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
