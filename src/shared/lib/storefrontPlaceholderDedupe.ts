import { EMBED_MARKER } from '../constants/embedContract.js';
import { escapeRegExp } from './regex.js';

const EMBED_V1_PAYLOAD_SOURCE = `${escapeRegExp(EMBED_MARKER.EMBED_V1_PREFIX)}([A-Za-z0-9_-]+)`;
const IFRAME_MARKER = escapeRegExp(EMBED_MARKER.IFRAME_WIDGET);
const NUMBERED_SECTION_SOURCE = `<!--${IFRAME_MARKER}:(\\d+)-->[\\s\\S]*?<!--/${IFRAME_MARKER}:\\1-->\\s*`;

/** Khóa dedupe placeholder / iframe — cùng org+ct+cid+bi. */
export function widgetEmbedConfigKey(parts: {
  org: string;
  ct: string;
  cid: string;
  blockIndex: string;
}): string {
  return [parts.org, parts.ct, parts.cid, parts.blockIndex || '0'].join(':');
}

/** Đếm payload embed duy nhất trong HTML (Haravan có thể strip comment trong DOM). */
export function countUniqueEmbedPayloadsInHtml(html: string): number {
  const re = new RegExp(EMBED_V1_PAYLOAD_SOURCE, 'g');
  const seen = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    if (!seen.has(m[1])) seen.add(m[1]);
  }
  return seen.size;
}

/** Chỉ số placeholder thừa (giữ phần tử đầu theo từng key). */
export function pickDuplicatePlaceholderIndices(keys: string[]): number[] {
  const seen = new Set<string>();
  const remove: number[] = [];
  keys.forEach((key, i) => {
    const k = key.trim();
    if (!k) return;
    if (seen.has(k)) remove.push(i);
    else seen.add(k);
  });
  return remove;
}

/**
 * Khi DOM có nhiều skin hơn số embed trong HTML → gỡ skin thừa (document order).
 * `maxKeep` = 0 nghĩa là không giới hạn theo HTML.
 */
export function pickOrphanPlaceholderIndices(totalVisible: number, maxKeep: number): number[] {
  if (maxKeep <= 0 || totalVisible <= maxKeep) return [];
  const remove: number[] = [];
  for (let i = maxKeep; i < totalVisible; i++) remove.push(i);
  return remove;
}

/** `wg:iframe-widget:N` — index trùng trong HTML. */
export function dedupeIframeWidgetIndexMarkersInHtml(html: string): string {
  const seen = new Set<string>();
  return html.replace(new RegExp(NUMBERED_SECTION_SOURCE, 'g'), (full: string, idx: string) => {
    if (seen.has(idx)) return '';
    seen.add(idx);
    return full;
  });
}
