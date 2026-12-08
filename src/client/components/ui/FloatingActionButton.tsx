import type { CSSProperties, ReactNode } from 'react';
import { Icon } from '@/client/components/ui/Icon';
import { cn } from '@/client/lib/cn';

export const FabTone = {
  Primary: 'primary',
  Surface: 'surface',
} as const;

export type FabTone = (typeof FabTone)[keyof typeof FabTone];

const TONE_CLASS: Record<FabTone, string> = {
  [FabTone.Primary]: 'bg-primary text-on-primary',
  [FabTone.Surface]: 'border-2 border-primary bg-surface text-primary',
};

const RING_CLASS: Record<FabTone, string> = {
  [FabTone.Primary]: 'bg-primary',
  [FabTone.Surface]: 'border-2 border-primary',
};

interface FloatingActionButtonProps {
  icon: string;
  label: string;
  ariaLabel: string;
  onClick: () => void;
  tone?: FabTone;
  filled?: boolean;
  showLabel?: boolean;
  attention?: boolean;
  enterDelayMs?: number;
  badge?: ReactNode;
  ariaExpanded?: boolean;
  ariaHaspopup?: 'dialog';
  ariaPressed?: boolean;
}

export function FloatingActionButton({
  icon,
  label,
  ariaLabel,
  onClick,
  tone = FabTone.Primary,
  filled = false,
  showLabel = true,
  attention = true,
  enterDelayMs = 0,
  badge,
  ariaExpanded,
  ariaHaspopup,
  ariaPressed,
}: FloatingActionButtonProps) {
  const delayStyle = { '--wg-fab-delay': `${enterDelayMs}ms` } as CSSProperties;
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-expanded={ariaExpanded}
      aria-haspopup={ariaHaspopup}
      aria-pressed={ariaPressed}
      onClick={onClick}
      style={delayStyle}
      className={cn('wg-fab relative inline-flex size-14 shrink-0 items-center justify-center rounded-full shadow-lg', TONE_CLASS[tone])}
    >
      {attention ? <span aria-hidden data-fab-ring className={cn('wg-fab-ring absolute inset-0 rounded-full', RING_CLASS[tone])} /> : null}
      <Icon name={icon} filled={filled} className="wg-fab-icon relative text-[28px]" />
      {showLabel ? (
        <span
          aria-hidden
          data-fab-label
          className="wg-fab-label absolute inset-y-0 right-full my-auto mr-3 h-fit whitespace-nowrap rounded-full border border-outline-variant bg-surface px-3.5 py-2 text-sm font-medium text-on-surface shadow-md"
        >
          {label}
        </span>
      ) : null}
      {badge}
    </button>
  );
}
