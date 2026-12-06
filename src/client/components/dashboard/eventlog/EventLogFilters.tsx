import { useEffect, useRef, useState } from 'react';
import { TrackingRangeTabs } from '@/client/components/dashboard/tracking/TrackingRangeTabs';
import { Icon } from '@/client/components/ui/Icon';
import { Select } from '@/client/components/ui/Select';
import { useDebouncedValue } from '@/client/hooks/useDebouncedValue';
import { cn } from '@/client/lib/cn';
import { contentSelectOptions } from '@/client/lib/eventLogContentOptions';
import type { EventLogParams } from '@/client/lib/eventLogQuery';
import { eventFilterLabel } from '@/client/lib/trackingFormat';
import { TRACKING_EVENT_FILTERS, TRACKING_EVENT_LOG_SEARCH_MAX_LENGTH } from '@/shared/constants/trackingReport';
import type { TrackingContentOption } from '@/shared/types/trackingReport';

const SEARCH_DEBOUNCE_MS = 400;

interface EventLogFiltersProps {
  params: EventLogParams;
  contents: readonly TrackingContentOption[];
  onChange: (change: Partial<EventLogParams>) => void;
}

export function EventLogFilters({ params, contents, onChange }: EventLogFiltersProps) {
  const [text, setText] = useState(params.q);
  const debounced = useDebouncedValue(text, SEARCH_DEBOUNCE_MS).trim();

  const onChangeRef = useRef(onChange);
  const lastEmittedQuery = useRef(params.q);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  useEffect(() => {
    if (debounced === lastEmittedQuery.current) return;
    lastEmittedQuery.current = debounced;
    onChangeRef.current({ q: debounced });
  }, [debounced]);

  return (
    <section aria-label="Bộ lọc sự kiện" className="rounded-xl border border-outline-variant bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-on-surface-variant">Khoảng thời gian</span>
          <TrackingRangeTabs value={params.range} onChange={(range) => onChange({ range })} />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs text-on-surface-variant">Loại sự kiện</span>
          <div role="group" aria-label="Loại sự kiện" className="flex flex-wrap gap-2">
            {TRACKING_EVENT_FILTERS.map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={kind === params.kind}
                onClick={() => onChange({ kind })}
                className={cn(
                  'h-10 rounded-[20px] border px-4 text-sm font-medium',
                  kind === params.kind
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-outline-variant text-on-surface-variant hover:bg-hover',
                )}
              >
                {eventFilterLabel(kind)}
              </button>
            ))}
          </div>
        </div>
        <div className="flex min-w-[220px] flex-col gap-1">
          <Select
            label="Nội dung"
            value={params.content}
            options={contentSelectOptions(contents, params.content)}
            onChange={(content) => onChange({ content })}
          />
        </div>
        <label className="flex min-w-[220px] flex-col gap-1">
          <span className="text-xs text-on-surface-variant">Sản phẩm</span>
          <span className="flex h-10 items-center gap-2 rounded border border-outline px-3 text-on-surface-variant focus-within:border-primary">
            <Icon name="search" className="text-[20px]" />
            <input
              type="search"
              value={text}
              maxLength={TRACKING_EVENT_LOG_SEARCH_MAX_LENGTH}
              onChange={(event) => setText(event.target.value)}
              placeholder="Tìm tên sản phẩm"
              aria-label="Tìm tên sản phẩm"
              className="min-w-0 flex-1 bg-transparent text-sm text-on-surface outline-none placeholder:text-on-surface-variant"
            />
          </span>
        </label>
      </div>
    </section>
  );
}
