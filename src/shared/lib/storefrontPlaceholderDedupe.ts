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
  const re = /wg:embed:v1:([A-Za-z0-9_-]+)/g;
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
  return html.replace(
    /<!--wg:iframe-widget:(\d+)-->[\s\S]*?<!--\/wg:iframe-widget:\1-->\s*/g,
    (full, idx: string) => {
      if (seen.has(idx)) return '';
      seen.add(idx);
      return full;
    },
  );
}
