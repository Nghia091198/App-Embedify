import { cn } from '@/client/lib/cn';

interface BrandMarkProps {
  tileClassName?: string;
  glyphClassName?: string;
}

export function BrandMark({ tileClassName = 'size-8 rounded-xl', glyphClassName = 'size-5' }: BrandMarkProps) {
  return (
    <span aria-hidden className={cn('flex shrink-0 items-center justify-center bg-accent text-sidebar', tileClassName)}>
      <svg viewBox="0 0 32 32" className={glyphClassName} fill="currentColor">
        <rect x="5" y="5" width="10" height="10" rx="2" />
        <rect x="17" y="5" width="10" height="10" rx="2" opacity="0.7" />
        <rect x="5" y="17" width="10" height="10" rx="2" opacity="0.7" />
        <rect x="17" y="17" width="10" height="10" rx="2" />
      </svg>
    </span>
  );
}
