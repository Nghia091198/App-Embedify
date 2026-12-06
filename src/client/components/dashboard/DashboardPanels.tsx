import { Button, ButtonVariant } from '@/client/components/ui/Button';
import { Icon } from '@/client/components/ui/Icon';
import { IconBadge } from '@/client/components/ui/IconBadge';
import { IconMeaning, type IconTone, TONE_BY_MEANING } from '@/client/components/ui/iconTones';
import { describeHistoryItem } from '@/client/lib/historyDescribe';
import { actorLabelOf, canOpenContent } from '@/client/lib/historyTree';
import { formatRelativeTimeVi } from '@/client/lib/formatRelativeTimeVi';
import { contentTypeLabel } from '@/shared/constants/contentType';
import type { DashboardAttentionItem, HistoryItem } from '@/shared/types/widget';

interface QuickAction {
  icon: string;
  tone: IconTone;
  title: string;
  description: string;
  onSelect: () => void;
}

export function QuickActions({ actions }: { actions: QuickAction[] }) {
  return (
    <section className="rounded-xl border border-outline-variant bg-surface p-4 shadow-card">
      <h2 className="mb-2 text-base font-medium text-on-surface">Thao tác nhanh</h2>
      <ul className="flex flex-col">
        {actions.map((action) => (
          <li key={action.title}>
            <button
              type="button"
              onClick={action.onSelect}
              className="flex min-h-14 w-full items-center gap-3 rounded-xl px-2 text-left hover:bg-hover"
            >
              <IconBadge icon={action.icon} tone={action.tone} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-on-surface">{action.title}</span>
                <span className="block text-xs text-on-surface-variant">{action.description}</span>
              </span>
              <Icon name="chevron_right" className="text-[22px] text-on-surface-variant" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface AttentionListProps {
  items: DashboardAttentionItem[];
  onOpen: (item: DashboardAttentionItem) => void;
}

export function AttentionList({ items, onOpen }: AttentionListProps) {
  return (
    <section className="rounded-xl border border-outline-variant bg-surface p-4 shadow-card">
      <h2 className="text-base font-medium text-on-surface">Cần xử lý</h2>
      <p className="mb-2 text-xs text-on-surface-variant">Nội dung có sản phẩm hết hàng trong block</p>
      {items.length === 0 ? (
        <p role="status" className="flex items-center gap-2 rounded-lg bg-subtle px-3 py-4 text-sm text-on-surface-variant">
          <Icon name="check_circle" className="text-[22px] text-primary" />
          Không có mục nào cần xử lý.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-outline-variant">
          {items.map((item) => (
            <li key={`${item.content_type}:${item.content_id}`} className="flex flex-wrap items-center gap-3 py-3">
              <IconBadge icon="inventory" tone={TONE_BY_MEANING[IconMeaning.OutOfStock]} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-on-surface">
                  {item.title ?? `${contentTypeLabel(item.content_type)} #${item.content_id}`}
                </p>
                <p className="text-xs text-on-surface-variant">{contentTypeLabel(item.content_type)}</p>
              </div>
              <span className="rounded-lg bg-tone-amber-bg px-2 py-0.5 text-xs font-medium text-on-surface">
                {item.out_of_stock_count} hết hàng
              </span>
              <Button variant={ButtonVariant.Outlined} onClick={() => onOpen(item)}>
                {canOpenContent(item.content_type, item.content_blog_id) ? 'Thay sản phẩm' : 'Mở danh sách'}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface RecentActivityProps {
  items: HistoryItem[];
  onSeeAll: () => void;
}

export function RecentActivity({ items, onSeeAll }: RecentActivityProps) {
  return (
    <section className="rounded-xl border border-outline-variant bg-surface p-4 shadow-card">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-base font-medium text-on-surface">Hoạt động gần đây</h2>
        <Button variant={ButtonVariant.Text} onClick={onSeeAll} aria-label="Xem tất cả lịch sử">
          Xem tất cả
        </Button>
      </div>
      {items.length === 0 ? (
        <p role="status" className="rounded-lg bg-subtle px-3 py-4 text-sm text-on-surface-variant">
          Chưa có hoạt động nào.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-outline-variant">
          {items.map((item) => {
            const line = describeHistoryItem(item)[0];
            return (
              <li key={item.id} className="py-3">
                <p className="text-sm font-medium text-on-surface">{line?.text}</p>
                <p className="truncate text-xs text-on-surface-variant">{item.content_title.trim() || 'Nội dung'}</p>
                <p className="text-xs text-on-surface-variant">
                  {actorLabelOf(item.actor)} · {formatRelativeTimeVi(item.created_at)}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
