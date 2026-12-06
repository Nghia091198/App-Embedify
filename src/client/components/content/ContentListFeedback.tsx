import { Button, ButtonVariant } from '@/client/components/ui/Button';
import { Icon } from '@/client/components/ui/Icon';
import { ContentBlockStatus } from '@/shared/constants/contentStatus';

interface EmptyStateProps {
  typeLabel: string;
  filtered: boolean;
  beyondFirstPage: boolean;
  onClearFilters: () => void;
  onFirstPage: () => void;
}

export function ContentEmptyState({ typeLabel, filtered, beyondFirstPage, onClearFilters, onFirstPage }: EmptyStateProps) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <Icon name="search_off" className="text-[40px] text-on-surface-variant" />
      <p className="text-sm text-on-surface-variant">
        {beyondFirstPage
          ? 'Trang này không có nội dung.'
          : filtered
            ? 'Không tìm thấy nội dung phù hợp.'
            : `Chưa có ${typeLabel.toLowerCase()} nào.`}
      </p>
      {beyondFirstPage ? (
        <Button variant={ButtonVariant.Outlined} onClick={onFirstPage}>
          Về trang 1
        </Button>
      ) : filtered ? (
        <Button variant={ButtonVariant.Outlined} onClick={onClearFilters}>
          Xoá bộ lọc
        </Button>
      ) : null}
    </div>
  );
}

interface ErrorStateProps {
  requestId: string | null;
  onRetry: () => void;
}

export function ContentErrorState({ requestId, onRetry }: ErrorStateProps) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <Icon name="error" className="text-[40px] text-on-surface-variant" />
      <p className="text-sm text-on-surface">Không tải được danh sách nội dung.</p>
      {requestId ? <p className="text-xs text-on-surface-variant">Mã yêu cầu: {requestId}</p> : null}
      <Button variant={ButtonVariant.Filled} onClick={onRetry}>
        Thử lại
      </Button>
    </div>
  );
}

interface TruncatedNoticeProps {
  status: ContentBlockStatus | undefined;
  scanned: number;
}

export function ContentTruncatedNotice({ status, scanned }: TruncatedNoticeProps) {
  const text =
    status === ContentBlockStatus.Configured
      ? `Chỉ tìm trong ${scanned} nội dung gần nhất.`
      : `Chỉ quét ${scanned} nội dung đầu tiên.`;
  return (
    <p role="status" className="mx-4 mb-3 flex items-center gap-2 rounded-lg bg-tone-amber-bg px-3 py-2 text-sm text-on-surface">
      <Icon name="info" className="text-[20px]" />
      {text}
    </p>
  );
}
