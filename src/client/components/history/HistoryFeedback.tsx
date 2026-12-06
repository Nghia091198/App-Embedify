import { Button, ButtonVariant } from '@/client/components/ui/Button';
import { Icon } from '@/client/components/ui/Icon';

const SKELETON_ROWS = [0, 1, 2] as const;

export function HistorySkeleton() {
  return (
    <div role="status" aria-label="Đang tải lịch sử" className="flex flex-col gap-2">
      {SKELETON_ROWS.map((row) => (
        <div key={row} className="h-14 animate-pulse rounded-xl bg-subtle" />
      ))}
    </div>
  );
}

interface HistoryEmptyProps {
  filtered: boolean;
  onClearFilters: () => void;
}

export function HistoryEmpty({ filtered, onClearFilters }: HistoryEmptyProps) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 rounded-xl border border-outline-variant bg-surface px-6 py-14 text-center shadow-card">
      <Icon name="history" className="text-[40px] text-on-surface-variant" />
      <p className="text-sm text-on-surface-variant">
        {filtered ? 'Không có hoạt động phù hợp với bộ lọc.' : 'Chưa có hoạt động nào.'}
      </p>
      {filtered ? (
        <Button variant={ButtonVariant.Outlined} onClick={onClearFilters}>
          Xoá bộ lọc
        </Button>
      ) : null}
    </div>
  );
}

interface HistoryErrorProps {
  requestId: string | null;
  onRetry: () => void;
}

export function HistoryError({ requestId, onRetry }: HistoryErrorProps) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-outline-variant bg-surface px-6 py-14 text-center shadow-card">
      <Icon name="error" className="text-[40px] text-on-surface-variant" />
      <p className="text-sm text-on-surface">Không tải được lịch sử.</p>
      {requestId ? <p className="text-xs text-on-surface-variant">Mã yêu cầu: {requestId}</p> : null}
      <Button onClick={onRetry}>Thử lại</Button>
    </div>
  );
}
