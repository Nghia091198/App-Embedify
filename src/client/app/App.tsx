import { useCallback, useEffect, useMemo, useState } from 'react';
import { AboutTab } from '@/client/components/AboutTab';
import { HistoryDropdown } from '@/client/components/HistoryDropdown';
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

function viewTitle(view: AppView): string {
  switch (view) {
    case 'content':
      return 'Nội dung';
    case 'settings':
      return 'Thiết lập';
    case 'history':
      return 'Lịch sử';
    case 'about':
      return 'Về chúng tôi';
    default: {
      const unhandled: never = view;
      return unhandled;
    }
  }
}

export function App() {
  const [tab, setTab] = useState<Tab>(() =>
    typeof window !== 'undefined' ? parseAppViewFromSearch(window.location.search) : 'content',
  );
  const [historyOpen, setHistoryOpen] = useState(false);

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

  const headerTitle = viewTitle(tab);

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
      setHistoryOpen(false);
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
            className="inline-flex items-center gap-2 rounded-lg bg-[#1d9e75] px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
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
    <div className="flex min-h-screen h-screen flex-col bg-white">
      <header className="grid grid-cols-[1fr_auto_1fr] items-center border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-3">
          <img src="/favicon.svg" alt="Embedify" className="h-10 w-10" />
          <div>
            <h1 className="text-sm font-bold text-slate-900">{WIDGET_DEFAULTS.APP_NAME}</h1>
            <p className="text-xs text-slate-500">{me.orgname ?? me.email ?? me.orgid}</p>
          </div>
        </div>
        <div className="relative justify-self-center">
          <div className="relative inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-emerald-50 via-white to-emerald-50 px-5 py-1.5 ring-1 ring-emerald-100 shadow-sm">
            <span className="size-1.5 rounded-full bg-[#1d9e75]" />
            <h2 className="text-sm font-bold tracking-wide text-slate-900">{headerTitle}</h2>
            <span className="size-1.5 rounded-full bg-[#1d9e75]" />
          </div>
          <span
            aria-hidden
            className="absolute left-1/2 -bottom-[7px] -translate-x-1/2 size-3 rotate-45 bg-gradient-to-br from-white to-emerald-50 ring-1 ring-emerald-100 [clip-path:polygon(0_100%,100%_0,100%_100%)]"
          />
        </div>
        <div className="flex items-center justify-end gap-2">
          <nav className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => {
                setHistoryOpen(false);
                goToView('content');
              }}
              className={
                tab === 'content'
                  ? 'rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 shadow-sm'
                  : 'rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900'
              }
            >
              Nội dung
            </button>
            <button
              type="button"
              onClick={() => {
                setHistoryOpen(false);
                goToView('settings');
              }}
              className={
                tab === 'settings'
                  ? 'rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 shadow-sm'
                  : 'rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900'
              }
            >
              Thiết lập
            </button>

            <HistoryDropdown
              open={historyOpen}
              onOpenChange={setHistoryOpen}
              onViewAll={() => {
                setHistoryOpen(false);
                goToView('history');
              }}
            />
          </nav>

          <div className="h-5 w-px bg-slate-200" aria-hidden />

          <button
            type="button"
            onClick={() => goToView('about')}
            className={
              tab === 'about'
                ? 'rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-900 transition-colors'
                : 'rounded-lg px-3 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-700'
            }
          >
            Về chúng tôi
          </button>

          <a
            href={APP_INFO.supportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1d9e75] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            <span className="material-symbols-outlined text-[14px]">support_agent</span>
            Liên hệ hỗ trợ
          </a>
        </div>
      </header>
      <main className="flex-1 overflow-hidden">
        <div className={tab === 'content' ? 'h-full' : 'hidden'}>
          <MainPage shopDomain={me.shop_domain ?? null} urlSyncActive={tab === 'content'} />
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
