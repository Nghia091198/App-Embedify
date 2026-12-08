import { TourTarget } from '@/client/content/onboardingTour';
import { Button, ButtonVariant } from '@/client/components/ui/Button';
import { Icon } from '@/client/components/ui/Icon';
import { cn } from '@/client/lib/cn';
import { outOfStockCount, positionLabel } from '@/client/lib/outlineModel';
import type { WidgetBlockRow } from '@/shared/types/widget';

interface BlockListProps {
  blocks: WidgetBlockRow[];
  activeBlockId: string | null;
  maxBlocks: number;
  saving: boolean;
  canSave: boolean;
  addBlockGate: { stt: number } | null;
  haravanHasStaleWidget: boolean;
  readOnly?: boolean;
  onSelectBlock: (id: string) => void;
  onDeleteBlock: (id: string) => void;
  onAddBlock: () => void;
  onSaveBeforeAdd: () => void;
  onReviewBeforeAdd: () => void;
  onCleanStaleWidget: () => void;
}

export function BlockList({
  blocks,
  activeBlockId,
  maxBlocks,
  saving,
  canSave,
  addBlockGate,
  haravanHasStaleWidget,
  readOnly = false,
  onSelectBlock,
  onDeleteBlock,
  onAddBlock,
  onSaveBeforeAdd,
  onReviewBeforeAdd,
  onCleanStaleWidget,
}: BlockListProps) {
  const atMax = blocks.length >= maxBlocks;

  return (
    <aside
      aria-label="Danh sách block"
      className="flex max-h-72 min-h-0 flex-col gap-3 overflow-y-auto border-b border-outline-variant bg-surface px-3 py-3 lg:max-h-none lg:border-b-0 lg:border-r"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-medium text-on-surface">Block</h2>
        <span className="text-xs text-on-surface-variant">
          {blocks.length} / {maxBlocks}
        </span>
      </div>

      <Button
        data-tour={TourTarget.AddBlock}
        onClick={onAddBlock}
        disabled={atMax || readOnly}
        className="w-full"
        title={readOnly ? 'Đang ở chế độ chỉ xem' : atMax ? `Tối đa ${maxBlocks} block cho mỗi nội dung` : undefined}
      >
        <Icon name="add" className="text-[20px]" />
        Thêm block
      </Button>

      {addBlockGate ? (
        <div className="rounded-lg bg-tone-amber-bg px-3 py-2.5 text-on-surface">
          <p className="text-xs font-medium">Bạn cần lưu block {addBlockGate.stt} trước khi thêm block mới.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button className="h-9" disabled={saving || !canSave} onClick={onSaveBeforeAdd}>
              Lưu block {addBlockGate.stt}
            </Button>
            <Button variant={ButtonVariant.Outlined} className="h-9 bg-surface" onClick={onReviewBeforeAdd}>
              Xem lại block {addBlockGate.stt}
            </Button>
          </div>
        </div>
      ) : null}

      {blocks.length === 0 && haravanHasStaleWidget ? (
        <div role="alert" className="rounded-lg bg-tone-amber-bg px-3 py-2.5 text-on-surface">
          <p className="text-xs font-medium leading-snug">
            Haravan vẫn còn mã widget cũ trong nội dung, trong khi app không còn block. Gỡ để website không còn khung
            widget trống.
          </p>
          <Button variant={ButtonVariant.Outlined} className="mt-2 h-9 bg-surface" disabled={saving} onClick={onCleanStaleWidget}>
            {saving ? 'Đang gỡ…' : 'Gỡ mã widget trên Haravan'}
          </Button>
        </div>
      ) : null}

      <ul className="flex flex-col gap-2">
        {blocks.map((block, index) => {
          const active = block.id === activeBlockId;
          const soldOut = outOfStockCount(block);
          return (
            <li key={block.id} className="relative">
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onSelectBlock(block.id)}
                className={cn(
                  'flex min-h-14 w-full items-center gap-3 rounded-xl border py-2 pl-3 pr-11 text-left transition-colors',
                  active
                    ? 'border-primary bg-hover text-on-surface'
                    : 'border-outline-variant bg-surface text-on-surface hover:bg-hover',
                )}
              >
                <span
                  className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-medium',
                    active ? 'bg-surface text-on-surface' : 'bg-subtle text-on-surface',
                  )}
                >
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">Block {index + 1}</span>
                  {block.title ? <span className="block truncate text-xs">{block.title}</span> : null}
                  <span className="mt-0.5 flex flex-wrap items-center gap-1 text-xs opacity-80">
                    <span>
                      {positionLabel(block.position)} · {block.product_ids.length} sản phẩm
                    </span>
                    {soldOut > 0 ? (
                      <span className="rounded-md bg-tone-amber-bg px-1.5 py-0.5 font-medium text-on-surface opacity-100">
                        {soldOut} hết hàng
                      </span>
                    ) : null}
                  </span>
                </span>
              </button>
              <button
                type="button"
                aria-label={`Xoá Block ${index + 1}`}
                title={`Xoá Block ${index + 1}`}
                onClick={() => onDeleteBlock(block.id)}
                disabled={readOnly}
                className="disabled:cursor-not-allowed disabled:opacity-40 absolute right-1 top-1 inline-flex size-10 items-center justify-center rounded-full text-on-surface-variant outline-none transition-colors hover:bg-tone-coral-bg hover:text-tone-coral-fg focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none"
              >
                <Icon name="delete" className="text-[20px]" />
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
