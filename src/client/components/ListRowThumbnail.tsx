import { ImageOff } from 'lucide-react';
import { cn } from '@/client/lib/cn';

interface ListRowThumbnailProps {
  src: string | null | undefined;
  className?: string;
}

export function ListRowThumbnail({ src, className }: ListRowThumbnailProps) {
  const url = typeof src === 'string' ? src.trim() : '';
  if (url) {
    return (
      <img
        src={url}
        alt=""
        className={cn(
          'size-12 shrink-0 rounded-md border border-outline-variant bg-surface object-cover',
          className,
        )}
      />
    );
  }
  return (
    <div
      className={cn(
        'flex size-12 shrink-0 items-center justify-center rounded-md border border-dashed border-outline-variant bg-subtle text-on-surface-variant',
        className,
      )}
      aria-hidden
    >
      <ImageOff className="size-5" strokeWidth={1.5} />
    </div>
  );
}
