import { Plus } from 'lucide-react';
import type { WidgetBlockRow } from '@/shared/types/widget';
import type { PositionOption } from '@/client/lib/positionParser';
import { cn } from '@/client/lib/cn';
import { BlockConfigAccordion } from '@/client/components/BlockConfigAccordion';

interface BlockInspectorProps {
  blocks: WidgetBlockRow[];
  activeBlock: WidgetBlockRow | null;
  onActiveBlock: (id: string) => void;
  maxBlocks: number;
  onAddBlock: () => void;
  onChangeBlock: (id: string, next: WidgetBlockRow) => void;
  onDeleteBlock: (id: string) => void;
  positionOptions: PositionOption[];
  saving: boolean;
  canSave: boolean;
  addBlockGate: { stt: number } | null;
  onSaveUnsavedBeforeAdd: () => void;
  onReviewUnsavedBeforeAdd: () => void;
  haravanHasStaleWidget: boolean;
  onCleanHaravanStaleWidget: () => void;
}

/** Cột phải màn soạn: chọn block (chip), thêm block, cấu hình block đang chọn. */
export function BlockInspector({
  blocks,
  activeBlock,
  onActiveBlock,
  maxBlocks,
  onAddBlock,
  onChangeBlock,
  onDeleteBlock,
  positionOptions,
  saving,
  canSave,
  addBlockGate,
  onSaveUnsavedBeforeAdd,
  onReviewUnsavedBeforeAdd,
  haravanHasStaleWidget,
  onCleanHaravanStaleWidget,
}: BlockInspectorProps) {
  const atMax = blocks.length >= maxBlocks;

  return (
    <section aria-label="Block trong nội dung" className="shrink-0 border-b border-slate-200 bg-white">
      <div className="flex flex-col gap-3 px-4 py-4">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Block trong bài</h2>

        {blocks.length === 0 && haravanHasStaleWidget ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">
            <p className="text-xs font-medium leading-snug text-amber-950">
              Haravan vẫn còn mã widget cũ trong nội dung, trong khi app không còn block. Gỡ để website không còn khung
              widget trống.
            </p>
            <button
              type="button"
              onClick={onCleanHaravanStaleWidget}
              disabled={saving}
              className="mt-2 inline-flex min-h-9 items-center rounded-lg border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-950 hover:bg-amber-100/80 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? 'Đang gỡ…' : 'Gỡ mã widget trên Haravan'}
            </button>
          </div>
        ) : null}

        <div role="group" aria-label="Chọn block" className="flex flex-wrap gap-2">
          {blocks.map((b, i) => {
            const active = activeBlock?.id === b.id;
            return (
              <button
                key={b.id}
                type="button"
                aria-pressed={active}
                onClick={() => onActiveBlock(b.id)}
                className={cn(
                  'inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold',
                  active ? 'border-2 border-brand bg-brand-soft text-brand-strong' : 'border border-slate-300 text-slate-700 hover:bg-slate-50',
                )}
              >
                Block {i + 1}
                <span className={cn('font-medium', active ? 'text-brand-strong' : 'text-slate-500')}>
                  · {b.product_ids.length} SP
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={onAddBlock}
            disabled={atMax}
            title={atMax ? `Tối đa ${maxBlocks} block cho mỗi nội dung` : undefined}
            className="inline-flex min-h-10 items-center gap-1 rounded-full border border-dashed border-slate-400 px-3.5 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="size-3.5" aria-hidden />
            Thêm block
          </button>
        </div>

        {blocks.length === 0 ? (
          <p className="text-[13px] text-slate-600">Chưa có block. Bấm “Thêm block”, hoặc thêm sản phẩm ở bên dưới để tạo block đầu tiên.</p>
        ) : null}

        {addBlockGate ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">
            <p className="text-xs font-medium text-amber-900">Bạn cần lưu block {addBlockGate.stt} trước khi thêm block mới.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onSaveUnsavedBeforeAdd}
                disabled={saving || !canSave}
                className="inline-flex min-h-9 items-center rounded-lg bg-brand px-3 text-xs font-semibold text-white hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-50"
              >
                Lưu block {addBlockGate.stt}
              </button>
              <button
                type="button"
                onClick={onReviewUnsavedBeforeAdd}
                className="inline-flex min-h-9 items-center rounded-lg border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100/80"
              >
                Xem lại block {addBlockGate.stt}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {activeBlock ? (
        <div className="px-4 pb-4">
          <BlockConfigAccordion
            block={activeBlock}
            blockOrdinal={Math.max(1, blocks.findIndex((b) => b.id === activeBlock.id) + 1)}
            positionOptions={positionOptions}
            onChange={(next) => onChangeBlock(activeBlock.id, next)}
            onDelete={() => onDeleteBlock(activeBlock.id)}
          />
        </div>
      ) : null}
    </section>
  );
}
