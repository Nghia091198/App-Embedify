import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { contentListPath } from '@/client/app/routes';
import { Icon } from '@/client/components/ui/Icon';
import { cn } from '@/client/lib/cn';
import { indicatorBoxOf, sameIndicatorBox, type IndicatorBox } from '@/client/lib/tabIndicator';
import { CONTENT_TYPES, ContentType, contentTypeLabel } from '@/shared/constants/contentType';
import type { WidgetContentType } from '@/shared/types/widget';

const TAB_ICON: Record<ContentType, string> = {
  [ContentType.Article]: 'article',
  [ContentType.Page]: 'web',
  [ContentType.Product]: 'inventory_2',
};

interface ContentTypeTabsProps {
  current: WidgetContentType;
  linkSearch: string;
  counts?: Partial<Record<WidgetContentType, number>>;
}

export function ContentTypeTabs({ current, linkSearch, counts }: ContentTypeTabsProps) {
  const trackRef = useRef<HTMLElement>(null);
  const tabRefs = useRef(new Map<WidgetContentType, HTMLAnchorElement>());
  const [box, setBox] = useState<IndicatorBox | null>(null);

  const measure = useCallback(() => {
    const next = indicatorBoxOf(tabRefs.current.get(current));
    setBox((prev) => (sameIndicatorBox(prev, next) ? prev : next));
  }, [current]);

  useLayoutEffect(() => {
    measure();
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, [measure, counts]);

  return (
    <nav
      ref={trackRef}
      aria-label="Loại nội dung"
      className="relative inline-flex max-w-full gap-1 overflow-x-auto rounded-[28px] bg-subtle p-1"
    >
      {box ? (
        <span
          aria-hidden
          className="pointer-events-none absolute top-1 h-10 rounded-[24px] bg-surface shadow-card transition-[left,width] duration-200 ease-out motion-reduce:transition-none"
          style={{ left: box.left, width: box.width }}
        />
      ) : null}
      {CONTENT_TYPES.map((type) => {
        const active = type === current;
        const count = counts?.[type];
        const label = contentTypeLabel(type);
        return (
          <Link
            key={type}
            ref={(element) => {
              if (element) tabRefs.current.set(type, element);
              else tabRefs.current.delete(type);
            }}
            to={{ pathname: contentListPath(type), search: linkSearch }}
            aria-current={active ? 'page' : undefined}
            aria-label={count === undefined ? label : `${label}, ${count} đã gắn block`}
            title={count === undefined ? undefined : `${count} ${label.toLowerCase()} đã gắn block`}
            className={cn(
              'relative z-10 inline-flex h-10 shrink-0 items-center gap-2 rounded-[24px] px-5 text-sm font-medium outline-none transition-colors duration-200',
              'focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none',
              active && !box && 'bg-surface shadow-card',
              active ? 'text-primary' : 'text-on-surface-variant hover:bg-primary/10 hover:text-on-surface',
            )}
          >
            <Icon name={TAB_ICON[type]} className="text-[20px]" />
            {label}
            {count === undefined ? null : (
              <span
                aria-hidden
                className={cn(
                  'inline-flex h-5 min-w-[22px] items-center justify-center rounded-full px-1.5 text-[11px] font-medium transition-colors duration-200',
                  active ? 'bg-primary text-on-primary' : 'bg-surface text-on-surface-variant',
                )}
              >
                {count}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
