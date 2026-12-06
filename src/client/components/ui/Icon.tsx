import { cn } from '@/client/lib/cn';

interface IconProps {
  name: string;
  filled?: boolean;
  className?: string;
}

const FILLED_SETTINGS = { fontVariationSettings: "'FILL' 1" } as const;

export function Icon({ name, filled = false, className }: IconProps) {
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
