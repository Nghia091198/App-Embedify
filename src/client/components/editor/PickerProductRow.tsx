import { ListRowThumbnail } from '@/client/components/ListRowThumbnail';
import { Icon } from '@/client/components/ui/Icon';
import { cn } from '@/client/lib/cn';
import type { AdminContentListItem } from '@/shared/types/widget';

interface PickerProductRowProps {
  item: AdminContentListItem;
  added: boolean;
  full: boolean;
  maxProducts: number;
  onAdd: (item: AdminContentListItem) => void;
}

export function PickerProductRow({ item, added, full, maxProducts, onAdd }: PickerProductRowProps) {
  const soldOut = item.available === false;
  return (
    <li className="flex items-center gap-3 border-b border-outline-variant px-3.5 py-2">
      <ListRowThumbnail src={item.thumbnail} className="size-11 rounded-lg" />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-[13px] font-medium leading-snug text-on-surface">{item.title}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-on-surface-variant">
          {item.price ? <span>{item.price}</span> : null}
          <span
            className={cn(
              'rounded-md px-1.5 py-px text-[11px] font-medium',
              soldOut ? 'bg-tone-amber-bg text-on-surface' : 'bg-tone-green-bg text-on-surface',
            )}
          >
            {soldOut ? 'Hết hàng' : 'Còn hàng'}
          </span>
          {item.published === false ? <span>Đang ẩn</span> : null}
        </p>
      </div>
      {added ? (
        <span className="inline-flex h-10 shrink-0 items-center gap-1 px-2 text-[13px] font-medium text-primary">
          <Icon name="check" className="text-[18px]" />
          Đã thêm
        </span>
      ) : (
        <button
          type="button"
          aria-label={`Thêm ${item.title} vào block`}
          disabled={full}
          title={full ? `Block đã đủ ${maxProducts} sản phẩm` : undefined}
          onClick={() => onAdd(item)}
          className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full bg-tone-green-bg px-3 text-[13px] font-medium text-tone-green-fg hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Icon name="add" className="text-[18px]" />
          Thêm
        </button>
      )}
    </li>
  );
}
