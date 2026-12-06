import { SettingsSection, settingsPath } from '@/client/app/routes';
import { FoxSyncNotice } from '@/client/components/plan/FoxSyncNotice';
import { PlanCurrentCard } from '@/client/components/plan/PlanCurrentCard';
import { PageFrame } from '@/client/components/layout/PageFrame';
import { Button } from '@/client/components/ui/Button';
import { Icon } from '@/client/components/ui/Icon';
import { useCarriedNavigation } from '@/client/hooks/useCarriedNavigation';
import { useThemeStatus } from '@/client/hooks/useThemeStatus';
import { usePlan } from '@/client/stores/planStore';

const SKELETON_BLOCKS = [0, 1] as const;

export function PlanPage() {
  const { go } = useCarriedNavigation();
  const { plan, loading, failed, reload } = usePlan();
  const theme = useThemeStatus();

  return (
    <PageFrame>
      <header>
        <h1 className="text-2xl font-medium text-on-surface">Gói dịch vụ</h1>
        <p className="mt-1 text-sm text-on-surface-variant">Trạng thái gói, quyền lợi và thanh toán của cửa hàng.</p>
      </header>

      {loading && !plan ? (
        <div role="status" aria-label="Đang tải gói dịch vụ" className="flex flex-col gap-4">
          {SKELETON_BLOCKS.map((item) => (
            <div key={item} className="h-[140px] animate-pulse rounded-xl bg-subtle" />
          ))}
        </div>
      ) : null}

      {failed && !plan ? (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-outline-variant bg-surface px-6 py-14 text-center shadow-card">
          <Icon name="error" className="text-[40px] text-on-surface-variant" />
          <p className="text-sm text-on-surface">Không tải được thông tin gói dịch vụ.</p>
          <Button onClick={reload}>Thử lại</Button>
        </div>
      ) : null}

      {plan ? (
        <>
          <PlanCurrentCard plan={plan} />
          <FoxSyncNotice theme={theme} onOpenTheme={() => go(settingsPath(SettingsSection.Theme))} />
        </>
      ) : null}
    </PageFrame>
  );
}
