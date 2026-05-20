/**
 * Gỡ section `<!--wg:iframe-widget:N-->…<!--/wg:iframe-widget:N-->` trùng `N` trong body_html.
 * Tránh storefront / admin hiện 2 placeholder cùng block.
 */
export function dedupeHaravanIframeWidgetSections(html: string): string {
  const seen = new Set<string>();
  let out = html ?? '';
  const numberedRe = /<!--wg:iframe-widget:(\d+)-->[\s\S]*?<!--\/wg:iframe-widget:\1-->\s*/g;
  out = out.replace(numberedRe, (full, idx) => {
    const key = `n:${idx}`;
    if (seen.has(key)) return '';
    seen.add(key);
    return full;
  });
  const legacyRe = /<!--wg:iframe-widget-->(?::\d+)?[\s\S]*?<!--\/wg:iframe-widget-->(?::\d+)?\s*/g;
  let legacyCount = 0;
  out = out.replace(legacyRe, (full) => {
    const key = 'legacy';
    if (seen.has(key)) return '';
    seen.add(key);
    legacyCount++;
    return full;
  });
  return out.replace(/\n{3,}/g, '\n\n').trimEnd();
}

export { pickDuplicatePlaceholderIndices } from './storefrontPlaceholderDedupe.js';
