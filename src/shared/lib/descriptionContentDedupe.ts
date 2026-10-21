import { approximateLiquidStripHtml, stripDescCheckMarkup } from './haravanProductDescription.js';

const WG_IFRAME_SECTION_RE =
  /<!--wg:iframe-widget(?::\d+)?-->[\s\S]*?<!--\/wg:iframe-widget(?::\d+)?-->/gi;

/**
 * Gỡ đoạn mô tả merchant lặp lại ngay sau widget (body_html = desc + widget + desc đầu).
 */
export function collapseDuplicateMerchantTailAfterWidgets(html: string): string {
  const src = html ?? '';
  if (!/<!--wg:iframe-widget/i.test(src)) return src.trimEnd();

  const tokens: string[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  const re = new RegExp(WG_IFRAME_SECTION_RE.source, 'gi');
  while ((m = re.exec(src)) !== null) {
    if (m.index > last) tokens.push(src.slice(last, m.index));
    tokens.push(m[0]);
    last = m.index + m[0].length;
  }
  if (last < src.length) tokens.push(src.slice(last));

  let out = '';
  let seenWidget = false;
  for (const token of tokens) {
    if (/^<!--wg:iframe-widget/i.test(token)) {
      out += token;
      seenWidget = true;
      continue;
    }
    const piecePlain = approximateLiquidStripHtml(stripDescCheckMarkup(token));
    if (seenWidget && piecePlain.length >= 30) {
      const accPlain = approximateLiquidStripHtml(stripDescCheckMarkup(out));
      if (piecePlain === accPlain) {
        continue;
      }
      /** Theme seemore hay clone đoạn cuối (bảo quản / lưu ý) — đã có trước widget. */
      if (accPlain.length >= 30 && accPlain.includes(piecePlain)) {
        continue;
      }
      const probeLen = Math.min(80, piecePlain.length);
      const probe = piecePlain.slice(0, probeLen);
      if (probe.length >= 24 && accPlain.startsWith(probe)) {
        continue;
      }
      if (
        accPlain.length >= 40 &&
        piecePlain.length >= 40 &&
        accPlain.slice(0, piecePlain.length) === piecePlain
      ) {
        continue;
      }
    }
    out += token;
  }
  return out.trimEnd();
}

/** Plain text bị ghép đôi y hệt (desc + desc) — cắt HTML tương ứng ~50%. */
export function collapseExactDuplicatePlainHtml(html: string): string {
  const trimmed = (html ?? '').trim();
  if (!trimmed) return trimmed;
  const plain = approximateLiquidStripHtml(stripDescCheckMarkup(trimmed));
  if (plain.length < 80) return trimmed;
  const half = Math.floor(plain.length / 2);
  for (let split = half - 24; split <= half + 24; split++) {
    if (split < 32 || split > plain.length - 32) continue;
    const head = plain.slice(0, split).trim();
    const tail = plain.slice(split).trim();
    if (head.length < 32 || tail.length < 32) continue;
    if (head !== tail) continue;
    const firstCloseP = trimmed.indexOf('</p>');
    if (firstCloseP !== -1) {
      return trimmed.slice(0, firstCloseP + 4).trimEnd();
    }
    const ratio = split / plain.length;
    return trimmed.slice(0, Math.max(1, Math.floor(trimmed.length * ratio))).trimEnd();
  }
  return trimmed;
}

/** Chuẩn hóa mô tả Haravan trước khi merge / hiển thị storefront. */
export function normalizeMerchantDescriptionHtml(html: string): string {
  let out = collapseDuplicateMerchantTailAfterWidgets(html ?? '');
  out = collapseExactDuplicatePlainHtml(out);
  return out;
}

/** So khớp plain text (storefront: ẩn host mô tả trùng). */
export function normalizePlainForCompare(text: string): string {
  return String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** Đoạn `fragment` đã xuất hiện trong `container` (substring — đoạn cuối bị theme clone). */
export function plainFragmentAlreadyInText(fragment: string, container: string): boolean {
  const frag = normalizePlainForCompare(fragment);
  const box = normalizePlainForCompare(container);
  if (frag.length < 20 || box.length < 20) return false;
  if (box.includes(frag)) return true;
  const probe = frag.slice(0, Math.min(60, frag.length));
  return probe.length >= 20 && box.includes(probe);
}

/** Hai đoạn plain gần giống nhau (theme render 2 container). */
export function descriptionPlainTextsAreNearDuplicate(a: string, b: string): boolean {
  const pa = normalizePlainForCompare(a);
  const pb = normalizePlainForCompare(b);
  if (pa.length < 40 || pb.length < 40) return false;
  if (pa === pb) return true;
  const probeLen = Math.min(80, Math.min(pa.length, pb.length));
  const probe = pa.slice(0, probeLen);
  if (probe.length < 24) return false;
  return pa.startsWith(probe) && pb.startsWith(probe);
}
