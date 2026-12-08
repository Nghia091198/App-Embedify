import { useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/client/components/ui/Icon';
import { cn } from '@/client/lib/cn';
import { actorInitials, type HistoryActorView } from '@/client/lib/historyTree';

const TOOLTIP_GAP_PX = 6;
const MISSING_EMAIL_TEXT = 'Chưa ghi nhận email cho thao tác này';

interface TooltipPosition {
  top: number;
  left: number;
}

interface HistoryActorNameProps {
  actor: HistoryActorView;
  className?: string;
}

export function HistoryActorName({ actor, className }: HistoryActorNameProps) {
  const tipId = useId();
  const nameRef = useRef<HTMLSpanElement>(null);
  const [position, setPosition] = useState<TooltipPosition | null>(null);
  const showTooltip = actor.email !== actor.label;
  const tooltipText = actor.email ?? MISSING_EMAIL_TEXT;

  const open = () => {
    const rect = nameRef.current?.getBoundingClientRect();
    if (rect) setPosition({ top: rect.bottom + TOOLTIP_GAP_PX, left: rect.left });
  };
  const close = () => setPosition(null);

  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1.5', className)}>
      <span
        aria-hidden
        className="inline-flex size-[18px] shrink-0 items-center justify-center rounded-full bg-subtle text-[10px] font-medium text-on-surface"
      >
        {actorInitials(actor.label)}
      </span>
      <span
        ref={nameRef}
        data-actor-email={actor.email ?? undefined}
        tabIndex={showTooltip ? 0 : undefined}
        aria-describedby={showTooltip ? tipId : undefined}
        onMouseEnter={showTooltip ? open : undefined}
        onMouseLeave={showTooltip ? close : undefined}
        onFocus={showTooltip ? open : undefined}
        onBlur={showTooltip ? close : undefined}
        className={cn(
          'truncate font-medium text-on-surface',
          showTooltip && 'cursor-help underline decoration-dotted underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-primary',
        )}
      >
        {actor.label}
      </span>
      {showTooltip ? (
        <span id={tipId} className="sr-only">
          {tooltipText}
        </span>
      ) : null}
      {showTooltip && position
        ? createPortal(
            <span
              role="tooltip"
              data-actor-tooltip
              style={{ top: position.top, left: position.left }}
              className="wg-fade-in pointer-events-none fixed z-[90] flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-on-surface px-2.5 py-1.5 text-xs font-medium text-surface shadow-md"
            >
              <Icon name={actor.email ? 'mail' : 'help'} className="text-[14px]" />
              {tooltipText}
            </span>,
            document.body,
          )
        : null}
    </span>
  );
}
