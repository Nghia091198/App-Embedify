import { TourTarget } from '@/client/content/onboardingTour';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, Loader2, MoveLeft } from 'lucide-react';
import { useConfig } from '@/client/hooks/useConfig';
import { saveConfig } from '@/client/services/configService';
import type { WidgetConfigParsed } from '@/shared/types/widget';
import { Toast } from '@/client/components/Toast';
import { ThemeColorStudio } from '@/client/components/settings/ThemeColorStudio';
import { ThemeSyncSection } from '@/client/components/settings/ThemeSyncSection';
import { useThemeStatus } from '@/client/hooks/useThemeStatus';
import { PAGE_INSET_CLASS, PAGE_WIDTH_CLASS } from '@/client/lib/pageLayout';
import { deriveFontFamilyFromImportUrl } from '@/shared/lib/widgetFont';
import { DEFAULT_SETTINGS_SECTION, SettingsSection } from '@/client/app/routes';
import { ensureOpen, initialOpen, toggleOpen } from '@/client/utils/openSet';

const SubTab = {
  General: 'general',
  ThemeCart: 'theme-cart',
  HtmlCss: 'html-css',
} as const;

type SubTab = (typeof SubTab)[keyof typeof SubTab];

const SUB_TABS: readonly { key: SubTab; label: string; section: SettingsSection }[] = [
  { key: SubTab.General, label: 'Giao diện', section: DEFAULT_SETTINGS_SECTION },
  { key: SubTab.ThemeCart, label: 'Theme & giỏ hàng', section: SettingsSection.Theme },
  { key: SubTab.HtmlCss, label: 'HTML / CSS', section: SettingsSection.Advanced },
];

type GeneralAccordionId = 'color' | 'display' | 'commerce';

const CONFIG_SNAPSHOT_KEYS: (keyof WidgetConfigParsed)[] = [
  'show_hidden_products',
  'max_blocks_per_content',
  'max_products_per_block',
  'enable_add_to_cart',
  'enable_quick_view',
  'primary_color',
  'show_price',
  'show_quantity',
  'show_product_thumbs',
  'product_thumb_count',
  'enable_contact',
  'contact_label',
  'contact_url',
  'custom_css',
  'font_import_url',
  'font_family',
  'theme_cart_count_selector',
  'theme_render_mode',
];

const COLOR_KEYS = new Set<keyof WidgetConfigParsed>(['primary_color']);

function fieldEqual(a: unknown, b: unknown, key: keyof WidgetConfigParsed): boolean {
  if (COLOR_KEYS.has(key)) {
    return String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
  }
  return a === b;
}

function configsEqual(a: WidgetConfigParsed, b: WidgetConfigParsed): boolean {
  for (const k of CONFIG_SNAPSHOT_KEYS) {
    if (!fieldEqual(a[k], b[k], k)) return false;
  }
  return true;
}

function accordionForSection(section: SettingsSection): GeneralAccordionId | null {
  switch (section) {
    case SettingsSection.Appearance:
      return 'color';
    case SettingsSection.ProductCard:
      return 'display';
    case SettingsSection.Contact:
      return 'commerce';
    case SettingsSection.Theme:
    case SettingsSection.Advanced:
      return null;
    default: {
      const unhandled: never = section;
      return unhandled;
    }
  }
}

function subTabForSection(section: SettingsSection): SubTab {
  switch (section) {
    case SettingsSection.Advanced:
      return SubTab.HtmlCss;
    case SettingsSection.Theme:
      return SubTab.ThemeCart;
    case SettingsSection.Appearance:
    case SettingsSection.ProductCard:
    case SettingsSection.Contact:
      return SubTab.General;
    default: {
      const unhandled: never = section;
      return unhandled;
    }
  }
}

interface SettingsTabProps {
  section: SettingsSection;
  onSectionChange: (section: SettingsSection) => void;
  onBackToContent: () => void;
}

export function SettingsTab({ section, onSectionChange, onBackToContent }: SettingsTabProps) {
  const { config, loading, reload } = useConfig();
  const theme = useThemeStatus();
  const themeHandlesCart = Boolean(theme.status?.supported && theme.status.declaration?.cartApi);
  const [draft, setDraft] = useState<WidgetConfigParsed | null>(null);
  const [saving, setSaving] = useState(false);
  const subTab = subTabForSection(section);
  const [openAccordions, setOpenAccordions] = useState<ReadonlySet<GeneralAccordionId>>(() =>
    initialOpen(accordionForSection(section)),
  );
  const toggleAccordion = (id: GeneralAccordionId) => setOpenAccordions((open) => toggleOpen(open, id));
  const [cartBadgeGuideOpen, setCartBadgeGuideOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<'success' | 'error'>('success');

  const dismissToast = useCallback(() => setToastMessage(null), []);

  useEffect(() => {
    if (config) setDraft(config);
  }, [config]);

  useEffect(() => {
    setOpenAccordions((open) => ensureOpen(open, accordionForSection(section)));
  }, [section]);

  const isDirty = useMemo(() => {
    if (!config || !draft) return false;
    return !configsEqual(config, draft);
  }, [config, draft]);

  function patch<K extends keyof WidgetConfigParsed>(key: K, value: WidgetConfigParsed[K]) {
    setDraft((d) => (d ? { ...d, [key]: value } : d));
  }

  const saveDisabled = saving || !isDirty;

  async function save() {
    if (!draft || !isDirty || saving) return;
    setSaving(true);
    try {
      const r = await saveConfig(draft);
      if (r.ok) {
        await reload({ silent: true });
        setToastVariant('success');
        setToastMessage('Lưu thành công');
      } else {
        setToastVariant('error');
        setToastMessage('Không lưu được. Thử lại sau.');
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading || !draft) {
    return <div className="p-6 text-sm text-on-surface-variant">Đang tải…</div>;
  }

  const htmlStructure = `<div class="wg-block wg-block--grid">
  <div class="wg-block-title">Tiêu đề block</div>
  <div class="wg-grid wg-cols-4 wg-cols-m-2">
    <div class="wg-product-card">
      <div class="wg-product-image-outer wg-product-image-outer--qv">
        <a class="wg-product-link"><div class="wg-product-image-wrap">...</div></a>
        <div class="wg-product-qv-overlay"><button class="wg-action-view wg-action-view--overlay">...</button></div>
      </div>
      <div class="wg-product-thumbs">...</div>
      <div class="wg-product-info">
        <div class="wg-product-sku">...</div>
        <div class="wg-product-name">...</div>
        <div class="wg-product-price-row">...</div>
        <div class="wg-product-actions">...</div>
      </div>
    </div>
  </div>
</div>`;

  return (
    <div className="flex h-full flex-col">
      <Toast message={toastMessage} onDismiss={dismissToast} variant={toastVariant} />

      <div className="flex flex-wrap items-center gap-2 border-b border-outline-variant bg-surface px-4">
        <div data-tour={TourTarget.SettingsTabs} role="tablist" aria-label="Mục cấu hình" className="flex min-w-0 flex-1 items-center">
          {SUB_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={subTab === t.key}
              onClick={() => onSectionChange(t.section)}
              className={`border-b-2 -mb-px shrink-0 px-4 py-3 text-sm font-semibold transition-colors ${
                subTab === t.key
                  ? 'border-primary text-primary'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-2 py-2">
          <button
            type="button"
            onClick={onBackToContent}
            className="flex items-center gap-1 rounded-lg border border-primary bg-surface px-4 py-2 text-sm font-semibold text-primary hover:bg-tone-blue-bg"
          >
            <MoveLeft className="size-4" aria-hidden />
            Quay lại
          </button>
          <button
            data-tour={TourTarget.SettingsSave}
            type="button"
            onClick={() => void save()}
            disabled={saveDisabled}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Đang lưu…
              </>
            ) : (
              'Lưu thiết lập'
            )}
          </button>
        </div>
      </div>

      <div className={`flex-1 overflow-y-auto ${PAGE_INSET_CLASS}`}>
        {subTab === SubTab.General && (
          <div className={`${PAGE_WIDTH_CLASS} space-y-6`}>
            <div className="overflow-hidden rounded-xl border border-outline-variant bg-surface divide-y divide-line shadow-card">
              <SettingsAccordionItem
                id="settings-acc-color"
                tourTarget={TourTarget.SettingsColor}
                title="Màu chủ đạo Loop Item"
                description="Nút, viền brand, giá, quickview trên storefront"
                expanded={openAccordions.has('color')}
                onToggle={() => toggleAccordion('color')}
              >
                <ThemeColorStudio
                  embedded
                  value={draft.primary_color}
                  onChange={(v) => patch('primary_color', v)}
                />
              </SettingsAccordionItem>

              <SettingsAccordionItem
                id="settings-acc-display"
                tourTarget={TourTarget.SettingsDisplay}
                title="Thiết lập Loop Item"
                description="Giá, thumbnail và quickview"
                expanded={openAccordions.has('display')}
                onToggle={() => toggleAccordion('display')}
              >
                <div className="space-y-3">
                  <Checkbox
                    label="Hiển thị giá"
                    checked={draft.show_price}
                    onChange={(v) => patch('show_price', v)}
                  />
                  <Checkbox
                    label="Hiển thị Xem nhanh (Quickview)"
                    checked={draft.enable_quick_view}
                    onChange={(v) => patch('enable_quick_view', v)}
                  />
                  <div className="space-y-1.5">
                    <Checkbox
                      label="Hiển thị thumbnail hình ảnh"
                      checked={draft.show_product_thumbs}
                      onChange={(v) => patch('show_product_thumbs', v)}
                    />
                    {draft.show_product_thumbs && (
                      <label className="flex flex-wrap items-center gap-3 pl-7 text-sm text-on-surface">
                        <span className="shrink-0">Số thumbnail</span>
                        <input
                          type="number"
                          min={1}
                          max={8}
                          value={draft.product_thumb_count}
                          onChange={(e) =>
                            patch(
                              'product_thumb_count',
                              Math.min(8, Math.max(1, Number(e.target.value) || 4)),
                            )
                          }
                          className="focus:border-primary focus:outline-none w-20 rounded-lg border border-outline-variant px-3 py-1.5 text-sm outline-none"
                        />
                        <span className="text-xs text-on-surface-variant">Mặc định 4 — lấy từ gallery sản phẩm</span>
                      </label>
                    )}
                  </div>
                </div>
              </SettingsAccordionItem>

              <SettingsAccordionItem
                id="settings-acc-commerce"
                tourTarget={TourTarget.SettingsCommerce}
                title="Tính năng mua hàng"
                description="Nút mua / liên hệ"
                expanded={openAccordions.has('commerce')}
                onToggle={() => toggleAccordion('commerce')}
              >
                <div className="space-y-3">
                  <Checkbox
                    label="Hiển thị nút Mua hàng"
                    checked={draft.enable_add_to_cart}
                    onChange={(v) => patch('enable_add_to_cart', v)}
                  />
                  {draft.enable_add_to_cart && (
                    <div className="ml-6 space-y-3 border-l-2 border-outline-variant pl-4">
                      <Checkbox
                        label="Hiển thị box chọn số lượng"
                        checked={draft.show_quantity}
                        onChange={(v) => patch('show_quantity', v)}
                      />
                      {!draft.show_quantity && (
                        <p className="text-xs leading-relaxed text-on-surface-variant">
                          Tắt — mỗi lần thêm giỏ mặc định số lượng = 1
                        </p>
                      )}
                    </div>
                  )}
                  {!draft.enable_add_to_cart && (
                    <div className="ml-6 space-y-3 border-l-2 border-outline-variant pl-4">
                      <Checkbox
                        label="Hiển thị nút Liên hệ thay thế"
                        checked={draft.enable_contact}
                        onChange={(v) => patch('enable_contact', v)}
                      />
                      {draft.enable_contact && (
                        <div className="space-y-2">
                          <label className="block text-sm text-on-surface">
                            Tiêu đề nút
                            <input
                              type="text"
                              value={draft.contact_label}
                              onChange={(e) => patch('contact_label', e.target.value)}
                              placeholder="Liên hệ"
                              className="focus:border-primary focus:outline-none mt-1 w-full rounded-lg border border-outline-variant px-3 py-2 text-sm outline-none"
                            />
                          </label>
                          <label className="block text-sm text-on-surface">
                            Đường dẫn
                            <input
                              type="text"
                              value={draft.contact_url}
                              onChange={(e) => patch('contact_url', e.target.value)}
                              placeholder="https://... hoặc /pages/lien-he"
                              className="focus:border-primary focus:outline-none mt-1 w-full rounded-lg border border-outline-variant px-3 py-2 text-sm outline-none"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </SettingsAccordionItem>
            </div>

          </div>
        )}

        {subTab === SubTab.ThemeCart && (
          <div className={`${PAGE_WIDTH_CLASS} space-y-6`}>
            <div data-tour={TourTarget.ThemeSync}>
              <ThemeSyncSection
                theme={theme}
                mode={draft.theme_render_mode}
                onModeChange={(m) => patch('theme_render_mode', m)}
              />
            </div>
            <section data-tour={TourTarget.CartBadge} aria-label="Số lượng giỏ hàng trên theme" className="rounded-xl border border-outline-variant bg-surface p-4 shadow-card">
              {themeHandlesCart && (
                <p className="mb-3 rounded-lg bg-tone-green-bg px-3 py-2 text-xs text-on-surface">
                  Theme của bạn tự cập nhật số lượng giỏ hàng — không cần điền ô này.
                </p>
              )}
              <label className="block text-sm text-on-surface">
                <span className="font-semibold text-on-surface">Selector badge giỏ (theme)</span>
                <input
                  type="text"
                  value={draft.theme_cart_count_selector}
                  onChange={(e) => patch('theme_cart_count_selector', e.target.value)}
                  placeholder=".header-cart-count hoặc .cart-count, #CartCount"
                  className="focus:border-primary focus:outline-none mt-1 w-full rounded-lg border border-outline-variant px-3 py-2 font-mono text-sm outline-none"
                />
                <span className="mt-1 block text-xs text-on-surface-variant">
                  Sau khi khách thêm giỏ từ widget, app sẽ cập nhật đúng ô số trên theme. Để trống nếu theme tự đổi số hoặc không có badge.
                </span>
              </label>
              <div className="mt-3 overflow-hidden rounded-lg border border-outline-variant">
                <SettingsAccordionItem
                  id="cart-badge-guide"
                  title="Hướng dẫn cách lấy className badge"
                  description="Mở cửa hàng → chuột phải số giỏ → copy tên class"
                  expanded={cartBadgeGuideOpen}
                  onToggle={() => setCartBadgeGuideOpen((v) => !v)}
                >
                  <CartBadgeSelectorGuide />
                </SettingsAccordionItem>
              </div>
            </section>
          </div>
        )}

        {subTab === SubTab.HtmlCss && (
          <div className={`${PAGE_WIDTH_CLASS} space-y-6`}>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:items-stretch">
              <section className="flex flex-col space-y-3 rounded-xl border border-outline-variant bg-surface p-4 shadow-card">
                <h2 className="text-sm font-bold text-on-surface">Font chữ</h2>
                <label className="block text-sm text-on-surface">
                  URL Import font (Google Fonts / CDN)
                  <input
                    type="text"
                    value={draft.font_import_url}
                    onChange={(e) => {
                      const url = e.target.value;
                      setDraft((d) => {
                        if (!d) return d;
                        const next = { ...d, font_import_url: url };
                        if (!d.font_family.trim()) {
                          const derived = deriveFontFamilyFromImportUrl(url);
                          if (derived) next.font_family = derived;
                        }
                        return next;
                      });
                    }}
                    placeholder="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro&display=swap"
                    className="focus:border-primary focus:outline-none outline-none mt-1 w-full rounded-lg border border-outline-variant px-3 py-2 font-mono text-sm"
                  />
                  <span className="mt-1 block text-xs text-on-surface-variant">
                    Inject &lt;link rel=&quot;stylesheet&quot; …&gt; vào widget
                  </span>
                </label>
                <label className="block text-sm text-on-surface">
                  Font-family
                  <input
                    type="text"
                    value={draft.font_family}
                    onChange={(e) => patch('font_family', e.target.value)}
                    placeholder="'Be Vietnam Pro', sans-serif"
                    className="focus:border-primary focus:outline-none outline-none mt-1 w-full rounded-lg border border-outline-variant px-3 py-2 font-mono text-sm"
                  />
                </label>
              </section>

              <section className="flex min-h-0 flex-col space-y-3 rounded-xl border border-outline-variant bg-surface p-4 shadow-card">
                <h2 className="text-sm font-bold text-on-surface">CSS tùy chỉnh</h2>
                <p className="text-xs text-on-surface-variant">
                  Ưu tiên cao nhất, ghi đè style mặc định.
                </p>
                <textarea
                  value={draft.custom_css}
                  onChange={(e) => patch('custom_css', e.target.value)}
                  rows={14}
                  spellCheck={false}
                  placeholder={`.wg-product-card {\n  border-radius: 12px;\n}\n\n.wg-btn-addcart {\n  background: black;\n}`}
                  className="min-h-[280px] w-full flex-1 rounded-lg border border-outline-variant px-3 py-2 font-mono text-sm leading-relaxed focus:border-primary focus:outline-none"
                />
              </section>

              <section className="flex min-h-0 flex-col space-y-3 rounded-xl border border-outline-variant bg-surface p-4 shadow-card">
                <h2 className="text-sm font-bold text-on-surface">HTML Structure</h2>
                <p className="text-xs text-on-surface-variant">Tham chiếu selector khi viết CSS.</p>
                <pre className="max-h-[min(420px,50vh)] min-h-[200px] flex-1 select-all overflow-auto rounded-lg bg-sidebar p-3 text-[11px] leading-relaxed text-on-sidebar lg:text-xs">
                  {htmlStructure}
                </pre>
              </section>
            </div>

          </div>
        )}
      </div>
    </div>
  );
}

function CartBadgeSelectorGuide() {
  return (
    <div className="space-y-3 text-sm text-on-surface">
      <p>
        Bạn chỉ cần làm <strong className="font-semibold text-on-surface">một lần</strong> cho mỗi theme cửa
        hàng. Làm trên <strong className="font-semibold text-on-surface">trang bán hàng</strong> (website khách
        xem), không phải trang admin Haravan.
      </p>
      <ol className="list-decimal space-y-2.5 pl-5">
        <li>
          Mở website cửa hàng trên máy tính (Chrome hoặc Cốc Cốc đều được).
        </li>
        <li>
          Tìm <strong className="font-semibold text-on-surface">icon giỏ hàng</strong> ở góc trên — thường có
          số nhỏ bên cạnh (0, 1, 2…).
        </li>
        <li>
          <strong className="font-semibold text-on-surface">Chuột phải</strong> đúng vào số đó hoặc icon giỏ →
          chọn <strong className="font-semibold text-on-surface">Kiểm tra</strong> (tiếng Anh: Inspect).
        </li>
        <li>
          Cửa sổ màu tối hiện bên dưới hoặc bên phải. Dòng được tô sáng là phần tử bạn vừa bấm — tìm đoạn{' '}
          <code className="rounded bg-surface px-1 py-0.5 font-mono text-xs text-on-surface">class=&quot;...&quot;</code>.
        </li>
        <li>
          Copy <strong className="font-semibold text-on-surface">một tên class</strong> trong dấu ngoặc kép.
          Ví dụ trong{' '}
          <code className="rounded bg-surface px-1 py-0.5 font-mono text-xs">class=&quot;header-cart-count&quot;</code>{' '}
          thì copy <code className="rounded bg-surface px-1 py-0.5 font-mono text-xs">header-cart-count</code>.
        </li>
        <li>
          Dán vào ô phía trên, thêm <strong className="font-semibold text-on-surface">dấu chấm</strong> ở đầu:{' '}
          <code className="rounded bg-surface px-1 py-0.5 font-mono text-xs">.header-cart-count</code> rồi bấm{' '}
          <strong className="font-semibold text-on-surface">Lưu thiết lập</strong>.
        </li>
        <li>
          Thử thêm sản phẩm từ widget — số trên giỏ theme phải tăng. Nếu không đổi, thử chọn dòng HTML cha
          gần icon giỏ hơn và lấy class khác.
        </li>
      </ol>
      <p className="text-xs text-on-surface-variant">
        Không thấy số trên giỏ? Chuột phải vào icon giỏ rồi làm lại. Có nhiều class thì chỉ cần một cái
        đúng; nếu vẫn không được, hỏi người chỉnh theme gửi giúp tên class badge giỏ hàng.
      </p>
    </div>
  );
}

function SettingsAccordionItem({
  id,
  title,
  description,
  expanded,
  onToggle,
  children,
  tourTarget,
}: {
  tourTarget?: TourTarget;
  id: string;
  title: string;
  description: string;
  expanded: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const triggerId = `${id}-trigger`;
  return (
    <div data-tour={tourTarget} className="bg-surface">
      <button
        type="button"
        id={triggerId}
        aria-expanded={expanded}
        aria-controls={id}
        onClick={onToggle}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-hover"
      >
        <div className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-on-surface">{title}</span>
          <span className="mt-0.5 block text-xs text-on-surface-variant">{description}</span>
        </div>
        <ChevronDown
          className={`size-5 shrink-0 text-on-surface-variant transition-transform duration-200 ${
            expanded ? 'rotate-180' : ''
          }`}
          aria-hidden
        />
      </button>
      {expanded ? (
        <div
          id={id}
          role="region"
          aria-labelledby={triggerId}
          className="border-t border-line bg-hover px-4 py-4"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

function Checkbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-on-surface">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 rounded border-outline accent-primary"
      />
      {label}
    </label>
  );
}
