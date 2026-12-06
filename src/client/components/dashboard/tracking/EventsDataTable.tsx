import { Link, type To } from 'react-router';
import { Icon } from '@/client/components/ui/Icon';
import { cn } from '@/client/lib/cn';
import {
  contentDisplayName,
  eventContentSub,
  eventDetailText,
  eventKindLabel,
  eventProductSub,
  formatClock,
  formatEventDay,
  productDisplayName,
} from '@/client/lib/trackingFormat';
import { TrackEventType } from '@/shared/constants/tracking';
import type { TrackingEventItem } from '@/shared/types/trackingReport';

function kindIcon(type: TrackEventType): string {
  return type === TrackEventType.ProductClick ? 'ads_click' : 'shopping_cart';
}

function kindBadgeClass(type: TrackEventType): string {
  switch (type) {
    case TrackEventType.AtcDirect:
      return 'bg-tone-green-bg text-tone-green-fg';
    case TrackEventType.AtcAssisted:
      return 'bg-tone-gold-bg text-tone-gold-fg';
    case TrackEventType.ProductClick:
      return 'bg-tone-blue-bg text-tone-blue-fg';
    default: {
      const unhandled: never = type;
      return unhandled;
    }
  }
}

const LINK_CLASS = 'block rounded-md hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';

interface EventsDataTableProps {
  items: readonly TrackingEventItem[];
  timeZone: string;
  now: Date;
  blockTarget: (item: TrackingEventItem) => To | null;
}

export function EventsDataTable({ items, timeZone, now, blockTarget }: EventsDataTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead>
          <tr className="border-y border-line text-sm text-on-surface-variant">
            <th scope="col" className="whitespace-nowrap px-5 py-2 font-medium">Thời gian</th>
            <th scope="col" className="px-3 py-2 font-medium">Sự kiện</th>
            <th scope="col" className="px-3 py-2 font-medium">Sản phẩm</th>
            <th scope="col" className="px-3 py-2 font-medium">Từ nội dung</th>
            <th scope="col" className="px-5 py-2 font-medium">Chi tiết</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const productSub = eventProductSub(item);
            const target = blockTarget(item);
            const productCell = (
              <>
                <span className="block font-medium text-on-surface">{productDisplayName(item.product_title, item.product_id)}</span>
                {productSub ? <span className="block text-xs text-on-surface-variant">{productSub}</span> : null}
              </>
            );
            const contentCell = (
              <>
                <span className="block font-medium text-on-surface">{contentDisplayName(item.content_title, item.content_id)}</span>
                <span className="block text-xs text-on-surface-variant">{eventContentSub(item)}</span>
              </>
            );
            return (
              <tr key={item.event_id} className="border-b border-line last:border-b-0">
                <td className="px-5 py-3 align-top">
                  <span className="block font-medium text-on-surface">{formatClock(item.occurred_at, timeZone)}</span>
                  <span className="block text-xs text-on-surface-variant">{formatEventDay(item.occurred_at, timeZone, now)}</span>
                </td>
                <td className="px-3 py-3 align-top">
                  <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-bold', kindBadgeClass(item.type))}>
                    <Icon name={kindIcon(item.type)} filled className="text-[18px]" />
                    {eventKindLabel(item.type)}
                  </span>
                </td>
                <td className="px-3 py-3 align-top">
                  {target ? (
                    <Link to={target} className={LINK_CLASS}>
                      {productCell}
                    </Link>
                  ) : (
                    productCell
                  )}
                </td>
                <td className="px-3 py-3 align-top">
                  {target ? (
                    <Link to={target} className={LINK_CLASS}>
                      {contentCell}
                    </Link>
                  ) : (
                    contentCell
                  )}
                </td>
                <td className="px-5 py-3 align-top text-on-surface">{eventDetailText(item, timeZone)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
