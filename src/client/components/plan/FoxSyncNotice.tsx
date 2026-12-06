import { Button, ButtonVariant } from '@/client/components/ui/Button';
import { Icon } from '@/client/components/ui/Icon';
import { isFoxTheme } from '@/client/lib/planView';
import type { ThemeStatusState } from '@/client/hooks/useThemeStatus';

interface FoxSyncNoticeProps {
  theme: ThemeStatusState;
  onOpenTheme: () => void;
}

export function FoxSyncNotice({ theme, onOpenTheme }: FoxSyncNoticeProps) {
  if (theme.loading) {
    return <div role="status" aria-label="Đang kiểm tra theme" className="h-[76px] animate-pulse rounded-xl bg-subtle" />;
  }
  const family = theme.status?.declaration?.family ?? null;
  const fox = isFoxTheme(family);
  const text = fox
    ? 'Cửa hàng đang dùng theme FOX: block tự khớp với giao diện của theme và đồng bộ loop sẵn có.'
    : family
      ? `Cửa hàng đang dùng theme ${family}: block vẫn hiển thị bình thường. Đội ngũ sẽ cài đồng bộ loop cho theme này sau khi bạn thanh toán.`
      : 'Chưa nhận diện được theme của cửa hàng. Block vẫn hiển thị bình thường.';
  return (
    <section
      aria-label="Nhận diện theme"
      className="flex flex-wrap items-center gap-3 rounded-xl border border-outline-variant bg-tone-teal-bg px-4 py-3"
    >
      <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-tone-teal-bg text-tone-teal-fg">
        <Icon name="sync" filled className="text-[22px]" />
      </span>
      <p className="min-w-0 flex-1 basis-64 text-sm text-on-surface">{text}</p>
      <Button variant={ButtonVariant.Outlined} onClick={onOpenTheme}>
        Xem thiết lập theme
      </Button>
    </section>
  );
}
