import { useCallback, useEffect, useMemo, useState } from 'react';
import { AboutTab } from '@/client/components/AboutTab';
import { AppSidebar } from '@/client/components/layout/AppSidebar';
import { SettingsTab } from '@/client/components/settings/SettingsTab';
import { onUnauthorized } from '@/client/lib/apiClient';
import { type AppView, navigateAppView, parseAppViewFromSearch } from '@/client/lib/appViewQuery';
import { APP_INFO } from '@/client/lib/appVersion';
import { HistoryPage } from '@/client/pages/HistoryPage';
import { MainPage } from '@/client/pages/MainPage';
import { AUTH_ME_PATH, buildInstallUrl, getCurrentMerchant, readOAuthError } from '@/client/services/authService';
import { oauthErrorMessage } from '@/shared/constants/oauthErrors';
import { WIDGET_DEFAULTS } from '@/shared/lib/widgetDefaults';
import type { AuthMeResponse } from '@/shared/types/adminApi';

type Tab = AppView;

export function App() {
  const [tab, setTab] = useState<Tab>(() =>
    typeof window !== 'undefined' ? parseAppViewFromSearch(window.location.search) : 'content',
  );

  const goToView = useCallback((next: Tab) => {
    navigateAppView(next);
    setTab(next);
  }, []);

  useEffect(() => {
    const view = parseAppViewFromSearch(window.location.search);
    if (view === 'content') return;
    navigateAppView(view, { rememberContentBeforeLeave: false });
  }, []);
  const [me, setMe] = useState<AuthMeResponse | null | false>(false);
  const [settingsMounted, setSettingsMounted] = useState(false);
  const [historyMounted, setHistoryMounted] = useState(false);
  /** Màn soạn block là toàn trang — ẩn sidebar. */
  const [editingContent, setEditingContent] = useState(false);
  const showSidebar = !(tab === 'content' && editingContent);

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

  useEffect(() => {
    if (tab === 'settings') setSettingsMounted(true);
    if (tab === 'history') setHistoryMounted(true);
  }, [tab]);

  useEffect(() => {
    const onPopState = () => {
      setTab(parseAppViewFromSearch(window.location.search));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (me === false) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-sm text-slate-500">Đang tải…</p>
      </div>
    );
  }

  if (!me?.orgid) {
    if (oauthError) {
      const installHref = buildInstallUrl(window.location.search);
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 px-4">
          <div className="max-w-md text-center">
            <p className="text-sm font-medium text-rose-600">{oauthErrorMessage(oauthError)}</p>
            <p className="mt-1 text-xs text-slate-400">Mã lỗi: {oauthError}</p>
          </div>
          <a
            href={installHref}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-strong"
          >
            Thử cấp quyền lại
          </a>
        </div>
      );
    }
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <p className="text-center text-sm text-slate-500">Đang chuyển đến Haravan để cấp quyền…</p>
      </div>
    );
  }

  return (
    <div className="flex h-screen min-h-screen flex-col bg-slate-50 md:flex-row">
      {showSidebar ? (
        <AppSidebar
          appName={WIDGET_DEFAULTS.APP_NAME}
          shopName={me.orgname ?? me.email ?? me.orgid}
          current={tab}
          onNavigate={goToView}
          supportUrl={APP_INFO.supportUrl}
        />
      ) : null}
      <main className="min-h-0 min-w-0 flex-1 overflow-hidden bg-white">
        <div className={tab === 'content' ? 'h-full' : 'hidden'}>
          <MainPage
            shopDomain={me.shop_domain ?? null}
            urlSyncActive={tab === 'content'}
            onEditorModeChange={setEditingContent}
          />
        </div>

        {(tab === 'settings' || settingsMounted) && (
          <div className={tab === 'settings' ? 'h-full' : 'hidden'}>
            <SettingsTab onBackToContent={() => goToView('content')} />
          </div>
        )}

        {(tab === 'history' || historyMounted) && (
          <div className={tab === 'history' ? 'h-full' : 'hidden'}>
            <HistoryPage onBack={() => goToView('content')} />
          </div>
        )}

        <div className={tab === 'about' ? 'h-full' : 'hidden'}>
          <AboutTab />
        </div>
      </main>
    </div>
  );
}
