import { Loader2, RefreshCw } from 'lucide-react';
import type { ThemeStatusState } from '@/client/hooks/useThemeStatus';
import { ThemeRenderMode } from '@/shared/constants/themeContract';
import type { ThemeStatusResponse } from '@/shared/types/theme';

const ThemeSyncState = {
  Loading: 'loading',
  Unreachable: 'unreachable',
  Standard: 'standard',
  Unsupported: 'unsupported',
  Synced: 'synced',
} as const;

type ThemeSyncState = (typeof ThemeSyncState)[keyof typeof ThemeSyncState];

function themeSyncState(loading: boolean, status: ThemeStatusResponse | null): ThemeSyncState {
  if (loading || !status) return ThemeSyncState.Loading;
  if (status.error) return ThemeSyncState.Unreachable;
  if (!status.declaration) return ThemeSyncState.Standard;
  return status.supported ? ThemeSyncState.Synced : ThemeSyncState.Unsupported;
}

interface ThemeSyncSectionProps {
  theme: ThemeStatusState;
  mode: ThemeRenderMode;
  onModeChange: (mode: ThemeRenderMode) => void;
}

/** Thiết lập › Theme & giỏ hàng — chế độ chuẩn cho mọi theme, thêm tuỳ chọn khi theme thuộc hệ sinh thái. */
export function ThemeSyncSection({ theme, mode, onModeChange }: ThemeSyncSectionProps) {
  const state = themeSyncState(theme.loading, theme.status);
  const declaration = theme.status?.declaration ?? null;

  return (
    <section aria-labelledby="theme-sync-title" className="rounded-xl border border-outline-variant bg-surface p-4 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="theme-sync-title" className="text-sm font-bold text-on-surface">
            Theme &amp; giỏ hàng
          </h2>
          <p className="mt-0.5 text-xs text-on-surface-variant">{stateSummary(state, declaration?.family, declaration?.version)}</p>
        </div>
        <button
          type="button"
          onClick={theme.recheck}
          disabled={state === ThemeSyncState.Loading}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-outline-variant px-3 text-xs font-semibold text-on-surface hover:bg-hover disabled:opacity-50"
        >
          {state === ThemeSyncState.Loading ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden />
          ) : (
            <RefreshCw className="size-3.5" aria-hidden />
          )}
          Nhận diện lại
        </button>
      </div>

      {state === ThemeSyncState.Synced && (
        <fieldset className="mt-4 space-y-2">
          <legend className="mb-2 text-sm font-semibold text-on-surface">Giao diện block</legend>
          <ModeOption
            checked={mode === ThemeRenderMode.Theme}
            onSelect={() => onModeChange(ThemeRenderMode.Theme)}
            title="Theo theme (khuyến nghị)"
            description="Dùng đúng thẻ sản phẩm của theme: giá, nhãn, swatch, yêu thích, xem nhanh, giỏ hàng nhanh."
          />
          <ModeOption
            checked={mode === ThemeRenderMode.Embedify}
            onSelect={() => onModeChange(ThemeRenderMode.Embedify)}
            title="Giao diện Embedify"
            description="Khung riêng, màu và phông chữ chọn ở các mục bên dưới."
          />
          {declaration?.cartApi && (
            <p className="rounded-lg bg-tone-green-bg px-3 py-2 text-xs text-on-surface">
              Giỏ hàng do theme xử lý: số lượng, giỏ hàng nhanh và khuyến mãi tự cập nhật — không cần cấu hình.
            </p>
          )}
        </fieldset>
      )}
    </section>
  );
}

function stateSummary(state: ThemeSyncState, family?: string, version?: string): string {
  switch (state) {
    case ThemeSyncState.Loading:
      return 'Đang nhận diện theme của cửa hàng…';
    case ThemeSyncState.Unreachable:
      return 'Không đọc được website cửa hàng (shop đặt mật khẩu hoặc tạm lỗi mạng). Block vẫn chạy ở chế độ chuẩn.';
    case ThemeSyncState.Standard:
      return 'Chế độ chuẩn: block hiển thị bằng giao diện Embedify, phù hợp mọi theme.';
    case ThemeSyncState.Unsupported:
      return `Theme ${family ?? ''} ${version ?? ''} dùng phiên bản đồng bộ mới hơn app hiện tại — block tạm chạy chế độ chuẩn.`;
    case ThemeSyncState.Synced:
      return `Đã nhận diện theme ${family ?? ''} · phiên bản ${version ?? ''} — đồng bộ đầy đủ.`;
    default: {
      const unhandled: never = state;
      return unhandled;
    }
  }
}

function ModeOption({
  checked,
  onSelect,
  title,
  description,
}: {
  checked: boolean;
  onSelect: () => void;
  title: string;
  description: string;
}) {
  return (
    <label
      className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${
        checked ? 'border-primary bg-hover' : 'border-outline-variant'
      }`}
    >
      <input
        type="radio"
        name="theme-render-mode"
        checked={checked}
        onChange={onSelect}
        className="mt-0.5 size-4 accent-primary"
      />
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-on-surface">{title}</span>
        <span className="mt-0.5 block text-xs text-on-surface-variant">{description}</span>
      </span>
    </label>
  );
}
