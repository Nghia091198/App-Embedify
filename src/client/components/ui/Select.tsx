import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/client/components/ui/Icon';
import { cn } from '@/client/lib/cn';
import { listboxKeyOf, moveListboxIndex, placePopup, type PopupPlacement } from '@/client/lib/listboxNav';

export interface SelectOption {
  value: string;
  label: string;
}

export const SelectVariant = {
  Field: 'field',
  Chip: 'chip',
  Compact: 'compact',
} as const;

export type SelectVariant = (typeof SelectVariant)[keyof typeof SelectVariant];

const CHIP_POPUP_MIN_WIDTH = 220;
const COMPACT_POPUP_MIN_WIDTH = 96;

interface SelectProps {
  label: string;
  value: string;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  variant?: SelectVariant;
  active?: boolean;
  fullWidth?: boolean;
  className?: string;
}

export function Select({
  label,
  value,
  options,
  onChange,
  disabled = false,
  variant = SelectVariant.Field,
  active = false,
  fullWidth = false,
  className,
}: SelectProps) {
  const isChip = variant === SelectVariant.Chip;
  const isCompact = variant === SelectVariant.Compact;
  const isInline = isChip || isCompact;
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [placement, setPlacement] = useState<PopupPlacement | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const baseId = useId();
  const labelId = `${baseId}-label`;
  const listId = `${baseId}-list`;
  const optionId = (index: number) => `${baseId}-opt-${index}`;

  const selectedIndex = options.findIndex((option) => option.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  const openList = () => {
    if (disabled) return;
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  };

  useLayoutEffect(() => {
    if (!open) return;
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) setPlacement(placePopup({ rect, viewportHeight: window.innerHeight }));
    listRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      if (event.target instanceof Node && listRef.current?.contains(event.target)) return;
      setOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && (triggerRef.current?.contains(event.target) || listRef.current?.contains(event.target))) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('resize', dismiss);
    window.addEventListener('scroll', dismiss, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', dismiss);
      window.removeEventListener('scroll', dismiss, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    document.getElementById(`${baseId}-opt-${activeIndex}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex, baseId]);

  const choose = (index: number) => {
    const option = options[index];
    if (option && option.value !== value) onChange(option.value);
    close(true);
  };

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openList();
    }
  };

  const onListKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const navKey = listboxKeyOf(event.key);
    if (navKey) {
      event.preventDefault();
      setActiveIndex((current) => moveListboxIndex({ count: options.length, current, key: navKey }));
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (activeIndex >= 0) choose(activeIndex);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key === 'Tab') close(false);
  };

  return (
    <div className={cn(isInline ? (fullWidth ? 'flex w-full' : 'inline-flex') : 'flex flex-col gap-1 text-xs text-on-surface-variant', className)}>
      <span id={labelId} className={isInline ? 'sr-only' : undefined}>
        {label}
      </span>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-labelledby={`${labelId} ${baseId}-value`}
        onClick={() => (open ? close(false) : openList())}
        onKeyDown={onTriggerKeyDown}
        className={cn(
          'flex h-10 min-w-0 items-center justify-between gap-2 border text-left text-sm outline-none transition-colors',
          'focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-60',
          isChip && (fullWidth ? 'w-full' : 'max-w-[300px]'),
          isChip && 'rounded-lg pl-3 pr-2',
          isCompact && 'rounded-lg border-outline-variant bg-surface pl-3 pr-1 font-medium text-on-surface hover:bg-hover',
          !isInline && 'w-full rounded-lg bg-surface px-3 text-on-surface hover:bg-hover',
          isChip &&
            (active
              ? 'border-transparent bg-primary text-on-primary'
              : 'border-outline-variant bg-surface text-on-surface hover:bg-hover'),
          !isInline && (open ? 'border-primary/40 ring-2 ring-primary/10' : 'border-outline-variant'),
          isInline && open && 'ring-2 ring-primary',
        )}
      >
        {isChip ? <span className={cn('shrink-0', active ? 'text-on-primary/75' : 'text-on-surface-variant')}>{label}:</span> : null}
        <span id={`${baseId}-value`} className={cn('min-w-0 truncate', isChip && 'font-medium', fullWidth && 'flex-1 text-left')}>
          {selected?.label ?? ''}
        </span>
        <Icon name="arrow_drop_down" className={cn('shrink-0 text-[24px] transition-transform', open && 'rotate-180')} />
      </button>
      {open && placement
        ? createPortal(
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              tabIndex={-1}
              aria-labelledby={labelId}
              aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
              onKeyDown={onListKeyDown}
              style={{
                position: 'fixed',
                left: placement.left,
                width: placement.width,
                minWidth: isChip ? CHIP_POPUP_MIN_WIDTH : isCompact ? COMPACT_POPUP_MIN_WIDTH : undefined,
                maxHeight: placement.maxHeight,
                ...(placement.openUp ? { bottom: window.innerHeight - placement.top } : { top: placement.top }),
              }}
              className="z-[70] overflow-y-auto overscroll-contain rounded-xl border border-outline-variant bg-surface py-1 text-sm text-on-surface shadow-lg outline-none"
            >
              {options.map((option, index) => {
                const isSelected = option.value === value;
                return (
                  <li
                    key={option.value}
                    id={optionId(index)}
                    role="option"
                    aria-selected={isSelected}
                    onPointerEnter={() => setActiveIndex(index)}
                    onClick={() => choose(index)}
                    className={cn(
                      'flex min-h-10 cursor-pointer items-center justify-between gap-2 px-3',
                      index === activeIndex && 'bg-subtle',
                      isSelected && 'font-medium text-primary',
                    )}
                  >
                    <span className="min-w-0 truncate">{option.label}</span>
                    {isSelected ? <Icon name="check" className="shrink-0 text-[20px]" /> : null}
                  </li>
                );
              })}
            </ul>,
            document.body,
          )
        : null}
    </div>
  );
}
