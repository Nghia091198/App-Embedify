import { useEffect, useMemo, useState } from 'react';
import { RouterProvider } from 'react-router/dom';
import { router } from '@/client/app/router';
import { onUnauthorized } from '@/client/lib/apiClient';
import { AUTH_ME_PATH, buildInstallUrl, getCurrentMerchant, readOAuthError } from '@/client/services/authService';
import { MerchantProvider } from '@/client/stores/MerchantProvider';
import { oauthErrorMessage } from '@/shared/constants/oauthErrors';
import type { AuthMeResponse } from '@/shared/types/adminApi';

export function App() {
  const [me, setMe] = useState<AuthMeResponse | null | false>(false);

  const oauthError = useMemo(
    () => (typeof window === 'undefined' ? null : readOAuthError(window.location.search)),
    [],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    void (async () => {
      const r = await getCurrentMerchant(ctrl.signal);
      if (r.error === 'aborted') return;
      setMe(r.ok && r.data ? r.data : null);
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

  useEffect(() => {
    if (me === false) return;
    if (me?.orgid) return;
    if (oauthError) return;
    window.location.replace(buildInstallUrl(window.location.search));
  }, [me, oauthError]);

  if (me === false) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-on-surface-variant">Đang tải…</p>
      </div>
    );
  }

  if (!me?.orgid) {
    if (oauthError) {
      const installHref = buildInstallUrl(window.location.search);
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4">
          <div className="max-w-md text-center">
            <p className="text-sm font-medium text-danger">{oauthErrorMessage(oauthError)}</p>
            <p className="mt-1 text-xs text-on-surface-variant">Mã lỗi: {oauthError}</p>
          </div>
          <a
            href={installHref}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-on-primary hover:opacity-90"
          >
            Thử cấp quyền lại
          </a>
        </div>
      );
    }
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <p className="text-center text-sm text-on-surface-variant">Đang chuyển đến Haravan để cấp quyền…</p>
      </div>
    );
  }

  return (
    <MerchantProvider merchant={me}>
      <RouterProvider router={router} />
    </MerchantProvider>
  );
}
