import { useIconFontReady } from '@/client/hooks/useIconFontReady';
import { cn } from '@/client/lib/cn';

interface IconProps {
  name: string;
  filled?: boolean;
  className?: string;
}

const FILLED_SETTINGS = { fontVariationSettings: "'FILL' 1" } as const;

export function Icon({ name, filled = false, className }: IconProps) {
  const fontReady = useIconFontReady();
  if (!fontReady) {
    return (
      <span aria-hidden="true" data-icon-loading="" className={cn('inline-flex size-[1em] items-center justify-center leading-none', className)}>
        <span className="block size-[0.7em] animate-spin rounded-full motion-reduce:animate-none border-2 border-current border-t-transparent opacity-50" />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn('material-symbols-rounded select-none leading-none', className)}
      style={filled ? FILLED_SETTINGS : undefined}
    >
      {name}
    </span>
  );
}
