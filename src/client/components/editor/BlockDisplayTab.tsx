import type { ReactNode } from 'react';
import { Button, ButtonVariant } from '@/client/components/ui/Button';
import { Select } from '@/client/components/ui/Select';
import { cn } from '@/client/lib/cn';
import type { PositionOption } from '@/client/lib/positionParser';
import type { WidgetBlockRow } from '@/shared/types/widget';

const GAP_PRESETS = [8, 12, 16, 24] as const;
const GAP_RANGE = { min: 8, max: 48, fallback: 12 } as const;
const DESKTOP_COLS = [2, 3, 4, 5] as const;
const MOBILE_COLS = [1, 2] as const;

function clampGapPx(n: number): number {
  if (!Number.isFinite(n)) return GAP_RANGE.fallback;
  return Math.min(GAP_RANGE.max, Math.max(GAP_RANGE.min, Math.round(n)));
}

const FIELD_CLASS =
  'h-10 w-full rounded border border-outline bg-surface px-3 text-sm text-on-surface outline-none focus:border-primary focus:ring-1 focus:ring-primary';

interface BlockDisplayTabProps {
  block: WidgetBlockRow;
  positionOptions: PositionOption[];
  onChange: (next: WidgetBlockRow) => void;
}

export function BlockDisplayTab({ block, positionOptions, onChange }: BlockDisplayTabProps) {
  return (
    <div className="flex flex-col gap-4">
      <Select
        label="Vị trí chèn"
        value={block.position}
        options={positionOptions}
        onChange={(position) => onChange({ ...block, position })}
      />

      <div role="group" aria-label="Kiểu hiển thị" className="flex flex-col gap-1">
        <span className="text-xs font-medium text-on-surface-variant">Kiểu hiển thị</span>
        <div className="flex gap-2">
          <ChoiceButton active={block.display_type === 'grid'} onClick={() => onChange({ ...block, display_type: 'grid' })}>
            Lưới sản phẩm
          </ChoiceButton>
          <ChoiceButton active={block.display_type === 'slider'} onClick={() => onChange({ ...block, display_type: 'slider' })}>
            Trượt
          </ChoiceButton>
        </div>
      </div>

      {block.display_type === 'grid' ? (
        <>
          <ChoiceRow label="Cột trên desktop">
            {DESKTOP_COLS.map((n) => (
              <ChoiceButton key={n} active={block.grid_desktop_cols === n} onClick={() => onChange({ ...block, grid_desktop_cols: n })}>
                {n}
              </ChoiceButton>
            ))}
          </ChoiceRow>
          <ChoiceRow label="Cột trên mobile">
            {MOBILE_COLS.map((n) => (
              <ChoiceButton key={n} active={block.grid_mobile_cols === n} onClick={() => onChange({ ...block, grid_mobile_cols: n })}>
                {n}
              </ChoiceButton>
            ))}
          </ChoiceRow>
        </>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-on-surface-variant">
            Slide trên desktop
            <input
              type="number"
              step="0.1"
              min="1"
              value={block.slider_desktop_count}
              onChange={(event) => onChange({ ...block, slider_desktop_count: Number(event.target.value) })}
              className={FIELD_CLASS}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-on-surface-variant">
            Slide trên mobile
            <input
              type="number"
              step="0.1"
              min="1"
              value={block.slider_mobile_count}
              onChange={(event) => onChange({ ...block, slider_mobile_count: Number(event.target.value) })}
              className={FIELD_CLASS}
            />
          </label>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-on-surface-variant">Khoảng cách giữa các sản phẩm</span>
        <div role="group" aria-label="Khoảng cách nhanh (px)" className="flex gap-2">
          {GAP_PRESETS.map((px) => (
            <ChoiceButton key={px} active={block.grid_gap_px === px} onClick={() => onChange({ ...block, grid_gap_px: px })}>
              {px}
            </ChoiceButton>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={GAP_RANGE.min}
            max={GAP_RANGE.max}
            step={1}
            value={block.grid_gap_px}
            onChange={(event) => onChange({ ...block, grid_gap_px: clampGapPx(Number(event.target.value)) })}
            aria-label="Thanh khoảng cách"
            className="h-2 min-w-0 flex-1 cursor-pointer accent-primary"
          />
          <input
            type="number"
            min={GAP_RANGE.min}
            max={GAP_RANGE.max}
            value={block.grid_gap_px}
            onChange={(event) => onChange({ ...block, grid_gap_px: clampGapPx(Number(event.target.value)) })}
            aria-label="Khoảng cách giữa các sản phẩm (px)"
            className={cn(FIELD_CLASS, 'w-20 text-center')}
          />
          <span className="text-xs text-on-surface-variant">px</span>
        </div>
      </div>
    </div>
  );
}

function ChoiceRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1">
      <span className="text-xs font-medium text-on-surface-variant">{label}</span>
      <div className="flex gap-2">{children}</div>
    </div>
  );
}

function ChoiceButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Button
      variant={active ? ButtonVariant.Tonal : ButtonVariant.Outlined}
      aria-pressed={active}
      onClick={onClick}
      className="min-w-10 flex-1 px-3"
    >
      {children}
    </Button>
  );
}
