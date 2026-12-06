import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const PRIMARY_FALLBACK = '#1d9e75';

const PRESETS = [
  '#e53935',
  '#fb8c00',
  '#fdd835',
  '#8d6e63',
  '#9ccc65',
  '#2e7d32',
  '#1d9e75',
  '#5e35b1',
  '#3949ab',
  '#1976d2',
  '#00acc1',
  '#aed581',
  '#000000',
  '#616161',
  '#bdbdbd',
  '#ffffff',
] as const;

function clamp(n: number, a: number, b: number): number {
  return Math.min(b, Math.max(a, n));
}

function expandHex3(h: string): string {
  const m = h.match(/^#([0-9A-Fa-f]{3})$/i);
  if (!m) return h;
  const g = m[1];
  return `#${g[0]}${g[0]}${g[1]}${g[1]}${g[2]}${g[2]}`.toLowerCase();
}

function parseColorToRgba(s: string): { r: number; g: number; b: number; a: number } {
  const t = s.trim();
  if (!t) return { r: 232, g: 64, b: 64, a: 1 };
  const hex6 = t.match(/^#([0-9A-Fa-f]{6})$/i);
  if (hex6) {
    const n = parseInt(hex6[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  const hex3 = t.match(/^#([0-9A-Fa-f]{3})$/i);
  if (hex3) return parseColorToRgba(expandHex3(t));
  const rgb = t.match(
    /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i,
  );
  if (rgb) {
    return {
      r: clamp(Math.round(Number(rgb[1])), 0, 255),
      g: clamp(Math.round(Number(rgb[2])), 0, 255),
      b: clamp(Math.round(Number(rgb[3])), 0, 255),
      a: rgb[4] != null && rgb[4] !== '' ? clamp(Number(rgb[4]), 0, 1) : 1,
    };
  }
  return { r: 232, g: 64, b: 64, a: 1 };
}

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const R = r / 255;
  const G = g / 255;
  const B = b / 255;
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const d = max - min;
  let h = 0;
  if (d > 1e-6) {
    if (max === R) h = ((G - B) / d + (G < B ? 6 : 0)) / 6;
    else if (max === G) h = ((B - R) / d + 2) / 6;
    else h = ((R - G) / d + 4) / 6;
  }
  const s = max === 0 ? 0 : d / max;
  const v = max;
  return { h, s, v };
}

function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  let R = 0;
  let G = 0;
  let B = 0;
  switch (i % 6) {
    case 0:
      R = v;
      G = t;
      B = p;
      break;
    case 1:
      R = q;
      G = v;
      B = p;
      break;
    case 2:
      R = p;
      G = v;
      B = t;
      break;
    case 3:
      R = p;
      G = q;
      B = v;
      break;
    case 4:
      R = t;
      G = p;
      B = v;
      break;
    default:
      R = v;
      G = p;
      B = q;
      break;
  }
  return { r: Math.round(R * 255), g: Math.round(G * 255), b: Math.round(B * 255) };
}

function rgbaToCss({ r, g, b, a }: { r: number; g: number; b: number; a: number }): string {
  if (a >= 0.999) {
    const h = (n: number) => n.toString(16).padStart(2, '0');
    return `#${h(r)}${h(g)}${h(b)}`.toLowerCase();
  }
  return `rgba(${r},${g},${b},${Math.round(a * 1000) / 1000})`;
}

interface ThemeColorStudioProps {
  value: string;
  onChange: (next: string) => void;
  /** Dùng trong accordion: bỏ card/viền ngoài và tiêu đề trùng với trigger */
  embedded?: boolean;
}

const inputLabelClass =
  'block text-[10px] font-semibold uppercase tracking-wide text-on-surface-variant';
const inputFieldClass =
  'mt-0.5 w-full min-w-0 rounded-md border border-outline-variant px-1.5 py-1 font-mono text-xs text-on-surface outline-none focus:border-primary focus:ring-1 focus:ring-primary/30';

/** Chỉnh màu chủ đạo widget (nút, viền brand, quickview, giá). */
export function ThemeColorStudio({ value, onChange, embedded }: ThemeColorStudioProps) {
  const [h, setH] = useState(0);
  const [s, setS] = useState(0);
  const [v, setV] = useState(1);
  const [a, setA] = useState(1);
  const [hexInput, setHexInput] = useState('');
  const svRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const alphaRef = useRef<HTMLDivElement>(null);
  const draggingSv = useRef(false);
  const hsvaRef = useRef({ h: 0, s: 0, v: 1, a: 1 });
  hsvaRef.current = { h, s, v, a };

  const stored = value ?? '';
  const effective = stored.trim() || PRIMARY_FALLBACK;

  const syncFromString = useCallback((css: string) => {
    const { r, g, b, a: al } = parseColorToRgba(css);
    const { h: hh, s: ss, v: vv } = rgbToHsv(r, g, b);
    setH(hh);
    setS(ss);
    setV(vv);
    setA(al);
    setHexInput(rgbaToCss(parseColorToRgba(css)));
  }, []);

  useEffect(() => {
    const eff = (value ?? '').trim() || PRIMARY_FALLBACK;
    syncFromString(eff);
  }, [value, syncFromString]);

  const hueColor = useMemo(() => {
    const { r, g, b } = hsvToRgb(h, 1, 1);
    return `rgb(${r},${g},${b})`;
  }, [h]);

  const previewCss = useMemo(() => rgbaToCss({ ...hsvToRgb(h, s, v), a }), [h, s, v, a]);
  const rgbCur = useMemo(() => parseColorToRgba(hexInput || effective), [hexInput, effective]);

  const commit = useCallback(
    (nextH: number, nextS: number, nextV: number, nextA: number) => {
      const { r, g, b } = hsvToRgb(nextH, nextS, nextV);
      const css = rgbaToCss({ r, g, b, a: nextA });
      setHexInput(css);
      onChange(css);
    },
    [onChange],
  );

  const setFromSv = (clientX: number, clientY: number) => {
    const el = svRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = clamp((clientX - rect.left) / rect.width, 0, 1);
    const y = clamp((clientY - rect.top) / rect.height, 0, 1);
    const ns = x;
    const nv = 1 - y;
    const { h: hh, a: aa } = hsvaRef.current;
    setS(ns);
    setV(nv);
    commit(hh, ns, nv, aa);
  };

  const onSvPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    draggingSv.current = true;
    setFromSv(e.clientX, e.clientY);
  };
  const onSvPointerMove = (e: React.PointerEvent) => {
    if (!draggingSv.current) return;
    setFromSv(e.clientX, e.clientY);
  };
  const onSvPointerUp = () => {
    draggingSv.current = false;
  };

  const setFromHue = (clientX: number) => {
    const el = hueRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nh = clamp((clientX - rect.left) / rect.width, 0, 1);
    const { s: ss, v: vv, a: aa } = hsvaRef.current;
    setH(nh);
    commit(nh, ss, vv, aa);
  };

  const setFromAlpha = (clientX: number) => {
    const el = alphaRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const na = clamp((clientX - rect.left) / rect.width, 0, 1);
    const { h: hh, s: ss, v: vv } = hsvaRef.current;
    setA(na);
    commit(hh, ss, vv, na);
  };

  const bindHueDrag = (e: React.PointerEvent) => {
    const el = hueRef.current;
    if (!el) return;
    el.setPointerCapture?.(e.pointerId);
    setFromHue(e.clientX);
    const move = (ev: PointerEvent) => setFromHue(ev.clientX);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      try {
        el.releasePointerCapture(e.pointerId);
      } catch {
        /* noop */
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const bindAlphaDrag = (e: React.PointerEvent) => {
    const el = alphaRef.current;
    if (!el) return;
    el.setPointerCapture?.(e.pointerId);
    setFromAlpha(e.clientX);
    const move = (ev: PointerEvent) => setFromAlpha(ev.clientX);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      try {
        el.releasePointerCapture(e.pointerId);
      } catch {
        /* noop */
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const onHexBlur = () => {
    const t = hexInput.trim();
    if (!t) {
      onChange(PRIMARY_FALLBACK);
      syncFromString(PRIMARY_FALLBACK);
      return;
    }
    const parsed = parseColorToRgba(t);
    const css = rgbaToCss(parsed);
    onChange(css);
    syncFromString(css);
  };

  const onRgbChange = (key: 'r' | 'g' | 'b', val: string) => {
    const n = clamp(Math.round(Number(val) || 0), 0, 255);
    const cur = parseColorToRgba(hexInput || effective);
    const next = { ...cur, [key]: n };
    const css = rgbaToCss(next);
    onChange(css);
    syncFromString(css);
  };

  const onAlphaPercent = (pct: string) => {
    const n = clamp(Math.round(Number(pct) || 0), 0, 100) / 100;
    const { h: hh, s: ss, v: vv } = hsvaRef.current;
    setA(n);
    commit(hh, ss, vv, n);
  };

  const thumbClass =
    'pointer-events-none absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface shadow ring-1 ring-outline-variant';

  return (
    <section
      className={
        embedded
          ? 'space-y-2.5'
          : 'overflow-hidden rounded-2xl border border-outline-variant bg-surface shadow-sm'
      }
    >
      <div className={embedded ? 'space-y-2.5' : 'space-y-2.5 p-4'}>
        {!embedded ? (
          <div>
            <h3 className="text-sm font-bold text-on-surface">Màu chủ đạo</h3>
            <p className="mt-0.5 text-xs text-on-surface-variant">
              Màu chính, nút, viền brand, giá và quickview trên storefront.
            </p>
          </div>
        ) : null}

        {/* Vùng chọn màu: SV + hue/alpha/preview */}
        <div className="grid grid-cols-[1fr_3.25rem] gap-2">
          <div
            ref={svRef}
            role="presentation"
            className="relative h-28 cursor-crosshair overflow-hidden rounded-lg border border-outline-variant shadow-inner sm:h-32"
            style={{
              background: `
                linear-gradient(to top, #000, transparent),
                linear-gradient(to right, #fff, ${hueColor})
              `,
            }}
            onPointerDown={onSvPointerDown}
            onPointerMove={onSvPointerMove}
            onPointerUp={onSvPointerUp}
            onPointerLeave={onSvPointerUp}
          >
            <div
              className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface shadow-md ring-1 ring-outline-variant"
              style={{ left: `${s * 100}%`, top: `${(1 - v) * 100}%` }}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-1.5">
            <div
              className="size-full min-h-[2.25rem] flex-1 rounded-lg border border-outline-variant shadow-inner"
              style={{ background: previewCss }}
              aria-hidden
            />
            <div
              ref={hueRef}
              role="slider"
              aria-valuemin={0}
              aria-valuemax={360}
              aria-valuenow={Math.round(h * 360)}
              className="relative h-2 w-full shrink-0 cursor-pointer rounded-full border border-outline-variant"
              style={{
                background:
                  'linear-gradient(to right,#f00 0%,#ff0 17%,#0f0 33%,#0ff 50%,#00f 67%,#f0f 83%,#f00 100%)',
              }}
              onPointerDown={bindHueDrag}
            >
              <div className={thumbClass} style={{ left: `${h * 100}%` }} />
            </div>
            <div
              ref={alphaRef}
              role="slider"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(a * 100)}
              className="relative h-2 w-full shrink-0 cursor-pointer rounded-full border border-outline-variant"
              style={{
                background: `linear-gradient(to right, transparent, ${hueColor}), repeating-conic-gradient(#ccc 0% 25%, #fff 0% 50%) 50% / 8px 8px`,
              }}
              onPointerDown={bindAlphaDrag}
            >
              <div className={thumbClass} style={{ left: `${a * 100}%` }} />
            </div>
          </div>
        </div>

        {/* Hex + RGB + Alpha — một hàng */}
        <div className="grid grid-cols-5 gap-1.5">
          <label className={inputLabelClass}>
            Hex
            <input
              type="text"
              value={hexInput}
              onChange={(e) => setHexInput(e.target.value)}
              onBlur={() => void onHexBlur()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              }}
              spellCheck={false}
              className={inputFieldClass}
            />
          </label>
          {(['r', 'g', 'b'] as const).map((k) => (
            <label key={k} className={inputLabelClass}>
              {k.toUpperCase()}
              <input
                type="number"
                min={0}
                max={255}
                value={rgbCur[k]}
                onChange={(e) => onRgbChange(k, e.target.value)}
                className={inputFieldClass}
              />
            </label>
          ))}
          <label className={inputLabelClass}>
            A %
            <input
              type="number"
              min={0}
              max={100}
              value={Math.round(a * 100)}
              onChange={(e) => onAlphaPercent(e.target.value)}
              className={inputFieldClass}
            />
          </label>
        </div>

        {/* Preset + reset */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <span className="w-full text-[10px] font-semibold uppercase tracking-wide text-on-surface-variant sm:w-auto sm:shrink-0">
            Màu có sẵn
          </span>
          <div className="flex min-w-0 flex-1 flex-wrap gap-1">
            {PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                title={c}
                onClick={() => {
                  onChange(c);
                  syncFromString(c);
                }}
                className={`size-6 rounded-md border shadow-sm transition-transform hover:scale-105 ${
                  c.toLowerCase() === '#ffffff' ? 'border-outline' : 'border-outline-variant'
                } ${previewCss.toLowerCase() === c.toLowerCase() ? 'ring-2 ring-primary ring-offset-1' : ''}`}
                style={{ background: c }}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              onChange(PRIMARY_FALLBACK);
              syncFromString(PRIMARY_FALLBACK);
            }}
            className="shrink-0 rounded-md border border-outline-variant px-2 py-1 text-[11px] font-semibold text-on-surface-variant hover:bg-hover"
          >
            Mặc định
          </button>
        </div>
      </div>
    </section>
  );
}
