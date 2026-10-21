import { APP_INFO } from '@/client/lib/appVersion';
import { getAboutFeatures, getAboutLimits, WIDGET_DEFAULTS } from '@/shared/lib/widgetDefaults';

export function AboutTab() {
  const features = getAboutFeatures();
  const limits = getAboutLimits();

  return (
    <div className="mx-auto p-6">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-10 lg:gap-8">
        <div className="flex flex-col gap-6 lg:col-span-3">
          <div className="flex items-center gap-4 rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-white p-6">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-[#1d9e75] shadow-md">
              <img src="/favicon.svg" alt="Embedify" className="h-10 w-10" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-slate-900">{WIDGET_DEFAULTS.APP_NAME}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                  v{APP_INFO.version}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs">
            <p className="font-semibold uppercase tracking-wide text-slate-500">Giới hạn mặc định</p>
            <dl className="space-y-1.5">
              {limits.map((row) => (
                <div key={row.label} className="flex justify-between gap-2">
                  <dt className="text-slate-500">{row.label}</dt>
                  <dd className="font-mono font-semibold text-slate-700">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="space-y-1 rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs text-slate-400">
            <div className="flex justify-between gap-2">
              <span>Phiên bản</span>
              <span className="font-mono font-semibold text-slate-600">{WIDGET_DEFAULTS.APP_VERSION}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Nền tảng</span>
              <span className="font-mono text-slate-500">Haravan</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-6 lg:col-span-7">
          <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-bold text-slate-900">Giới thiệu</h2>
            <p className="text-sm leading-relaxed text-slate-600">
              <strong>{WIDGET_DEFAULTS.APP_NAME}</strong> giúp bạn chèn nhóm sản phẩm trực tiếp vào nội dung bài
              viết, trang nội dung và trang sản phẩm trên Haravan — không cần chỉnh theme hay viết code.
            </p>
            <ul className="space-y-2 text-sm text-slate-600">
              {features.map(([icon, text]) => (
                <li key={icon} className="flex items-start gap-2.5">
                  <span className="material-symbols-outlined mt-0.5 shrink-0 text-[18px] text-[#1d9e75]">
                    {icon}
                  </span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-bold text-slate-900">Hỗ trợ</h2>
            <div className="space-y-2 text-sm text-slate-600">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-slate-400">mail</span>
                <a
                  href={`mailto:${WIDGET_DEFAULTS.APP_SUPPORT_EMAIL}`}
                  className="font-medium text-[#1d9e75] hover:underline"
                >
                  {WIDGET_DEFAULTS.APP_SUPPORT_EMAIL}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-slate-400">help</span>
                <a
                  href={WIDGET_DEFAULTS.APP_SUPPORT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[#1d9e75] hover:underline"
                >
                  Zalo
                </a>
              </div>
            </div>
            <p className="pt-1 text-xs text-slate-400">Thời gian phản hồi: trong vòng 24 giờ làm việc.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
