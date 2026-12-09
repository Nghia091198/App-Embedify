import { useEffect, useMemo, useState } from 'react';
import { RouterProvider } from 'react-router/dom';
import { router } from '@/client/app/router';
import { AuthStatusScreen } from '@/client/components/auth/AuthStatusScreen';
import { onOrgMismatch, onUnauthorized, setApiOrgContext } from '@/client/lib/apiClient';
import { AUTH_ME_PATH, buildInstallUrl, getCurrentMerchant, readOAuthError } from '@/client/services/authService';
import { MerchantProvider } from '@/client/stores/MerchantProvider';
import {
  clearOrgSwitchMemory,
  isLoggedOutLanding,
  landedOnRequestedOrg,
  OrgLandingKind,
  readOrgSwitchMemory,
  rememberOrgSwitchAttempt,
  rememberOrgSwitchDeclined,
  resolveOrgLanding,
} from '@/client/utils/orgLanding';
import { oauthErrorMessage } from '@/shared/constants/oauthErrors';
import type { AuthMeResponse } from '@/shared/types/adminApi';

function currentSearch(): string {
  return typeof window === 'undefined' ? '' : window.location.search;
}

function goToInstall(): void {
  window.location.replace(buildInstallUrl(window.location.search));
}

export function App() {
  const [me, setMe] = useState<AuthMeResponse | null | false>(false);
  const [sessionMoved, setSessionMoved] = useState(false);
  const [orgSwitchMemory, setOrgSwitchMemory] = useState(readOrgSwitchMemory);

  const oauthError = useMemo(() => readOAuthError(currentSearch()), []);
  const loggedOut = useMemo(() => isLoggedOutLanding(currentSearch()), []);

  useEffect(() => {
    const ctrl = new AbortController();
    void (async () => {
      const r = await getCurrentMerchant(ctrl.signal);
      if (r.error === 'aborted') return;
      const merchant = r.ok && r.data ? r.data : null;
      setApiOrgContext(merchant?.orgid ? String(merchant.orgid) : null);
      setMe(merchant);
    })();
    return () => ctrl.abort();
  }, []);

  /**
   * 401 từ bất kỳ /api/* nào (session bị xoá / cookie hết hạn giữa chừng)
   * → đưa về trạng thái chưa đăng nhập, effect bên dưới sẽ chuyển sang /api/auth/install.
   */
  useEffect(
    () =>
      onUnauthorized((url) => {
        if (url.startsWith(AUTH_ME_PATH)) return;
        setMe((prev) => (prev ? null : prev));
      }),
    [],
  );

  useEffect(() => onOrgMismatch(() => setSessionMoved(true)), []);

  const currentOrg = me && me.orgid ? String(me.orgid) : null;
  const landing = useMemo(
    () => resolveOrgLanding(currentSearch(), currentOrg, orgSwitchMemory),
    [currentOrg, orgSwitchMemory],
  );

  useEffect(() => {
    if (!currentOrg) return;
    if (landing.kind === OrgLandingKind.Reauthorize) {
      rememberOrgSwitchAttempt(landing.requestedOrg);
      goToInstall();
      return;
    }
    if (landing.kind === OrgLandingKind.Ready && landedOnRequestedOrg(currentSearch(), currentOrg)) clearOrgSwitchMemory();
  }, [currentOrg, landing]);

  useEffect(() => {
    if (me === false) return;
    if (me?.orgid) return;
    if (oauthError || loggedOut) return;
    goToInstall();
  }, [me, oauthError, loggedOut]);

  if (sessionMoved) {
    return (
      <AuthStatusScreen
        title="Phiên đăng nhập đã chuyển sang shop khác"
        detail="Bạn vừa mở hoặc đổi sang shop khác ở một tab khác. Mỗi trình duyệt chỉ đăng nhập một shop tại một thời điểm — tải lại để làm việc tiếp."
        actions={[{ label: 'Tải lại', onClick: () => window.location.reload(), primary: true }]}
      />
    );
  }

  if (me === false) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-on-surface-variant">Đang tải…</p>
      </div>
    );
  }

  if (!me?.orgid) {
    if (oauthError) {
      return (
        <AuthStatusScreen
          tone="danger"
          title={oauthErrorMessage(oauthError)}
          detail={`Mã lỗi: ${oauthError}`}
          actions={[{ label: 'Thử cấp quyền lại', onClick: goToInstall, primary: true }]}
        />
      );
    }
    if (loggedOut) {
      return (
        <AuthStatusScreen
          title="Bạn đã đăng xuất khỏi Embedify"
          detail="Mở lại app từ trang quản trị Haravan, hoặc đăng nhập lại để chọn shop."
          actions={[{ label: 'Đăng nhập lại', onClick: goToInstall, primary: true }]}
        />
      );
    }
    return <AuthStatusScreen title="Đang chuyển đến Haravan để cấp quyền…" />;
  }

  if (landing.kind === OrgLandingKind.Reauthorize) {
    return <AuthStatusScreen title="Đang chuyển sang shop bạn vừa mở để cấp quyền…" />;
  }

  if (landing.kind === OrgLandingKind.Mismatch) {
    const shopName = me.orgname ?? me.shop_domain ?? currentOrg;
    const requestedOrg = landing.requestedOrg;
    return (
      <AuthStatusScreen
        title="Link này mở cho một shop khác"
        detail={`Embedify đang đăng nhập shop ${shopName}. Haravan chưa cấp quyền cho shop ${requestedOrg} với tài khoản hiện tại.`}
        actions={[
          {
            label: 'Cấp quyền lại cho shop này',
            primary: true,
            onClick: () => {
              rememberOrgSwitchAttempt(requestedOrg);
              goToInstall();
            },
          },
          {
            label: `Tiếp tục với ${shopName}`,
            onClick: () => {
              rememberOrgSwitchDeclined(requestedOrg);
              setOrgSwitchMemory(readOrgSwitchMemory());
            },
          },
        ]}
      />
    );
  }

  return (
    <MerchantProvider merchant={me}>
      <RouterProvider router={router} />
    </MerchantProvider>
  );
}
