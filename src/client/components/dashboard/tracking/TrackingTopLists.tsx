import { Icon } from '@/client/components/ui/Icon';
import { cn } from '@/client/lib/cn';
import { contentDisplayName, productDisplayName } from '@/client/lib/trackingFormat';
import { contentTypeLabel } from '@/shared/constants/contentType';
import type { TrackingTopContent, TrackingTopProduct } from '@/shared/types/trackingReport';

const EMPTY_TEXT = 'Chưa có lượt thêm giỏ trong khoảng này.';
const CARD_CLASS = 'rounded-xl border border-outline-variant bg-surface p-5 shadow-card';

function CartCountBadge({ count }: { count: number }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-tone-green-bg px-3 py-1.5 text-tone-green-fg">
      <Icon name="shopping_cart" filled className="text-[20px]" />
      <span className="text-2xl font-bold leading-none">{count}</span>
      <span className="text-sm font-bold"> giỏ</span>
    </span>
  );
}

interface TopProductsProps {
  items: readonly TrackingTopProduct[];
}

export function TopProductsList({ items }: TopProductsProps) {
  return (
    <section aria-label="Sản phẩm được thêm giỏ nhiều nhất" className={CARD_CLASS}>
      <h2 className="text-lg font-medium text-on-surface">Sản phẩm được thêm giỏ nhiều nhất</h2>
      {items.length === 0 ? (
        <p role="status" className="mt-3 text-sm text-on-surface-variant">{EMPTY_TEXT}</p>
      ) : (
        <ol className="mt-3 flex flex-col">
          {items.map((item) => (
            <li key={item.product_id} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
              {item.image ? (
                <img src={item.image} alt="" className="size-12 shrink-0 rounded-lg bg-subtle object-cover" />
              ) : (
                <span aria-hidden className="size-12 shrink-0 rounded-lg bg-subtle" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-on-surface">
                  {productDisplayName(item.title, item.product_id)}
                </span>
                <span className="block text-xs text-on-surface-variant">{item.clicks} lượt bấm</span>
              </span>
              <CartCountBadge count={item.atc} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

interface TopContentsProps {
  items: readonly TrackingTopContent[];
}

export function TopContentsList({ items }: TopContentsProps) {
  return (
    <section aria-label="Nội dung hiệu quả nhất" className={CARD_CLASS}>
      <h2 className="text-lg font-medium text-on-surface">Nội dung hiệu quả nhất</h2>
      {items.length === 0 ? (
        <p role="status" className="mt-3 text-sm text-on-surface-variant">{EMPTY_TEXT}</p>
      ) : (
        <ol className="mt-3 flex flex-col">
          {items.map((item, index) => (
            <li key={`${item.content_type}:${item.content_id}`} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
              <span
                aria-hidden
                className={cn(
                  'flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                  index === 0 ? 'bg-accent text-sidebar' : 'bg-subtle text-on-surface',
                )}
              >
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-on-surface">
                  {contentDisplayName(item.title, item.content_id)}
                </span>
                <span className="block text-xs text-on-surface-variant">
                  {contentTypeLabel(item.content_type)} · {item.clicks} lượt bấm
                </span>
              </span>
              <CartCountBadge count={item.atc} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
