import { EMBED_MARKER } from '../constants/embedContract.js';
import { escapeRegExp } from './regex.js';

const IFRAME_MARKER = escapeRegExp(EMBED_MARKER.IFRAME_WIDGET);
const NUMBERED_SECTION_SOURCE = `<!--${IFRAME_MARKER}:(\\d+)-->[\\s\\S]*?<!--/${IFRAME_MARKER}:\\1-->\\s*`;
const LEGACY_SECTION_SOURCE = `<!--${IFRAME_MARKER}-->(?::\\d+)?[\\s\\S]*?<!--/${IFRAME_MARKER}-->(?::\\d+)?\\s*`;

/**
 * Gỡ section `<!--wg:iframe-widget:N-->…<!--/wg:iframe-widget:N-->` trùng `N` trong body_html.
 * Tránh storefront / admin hiện 2 placeholder cùng block.
 */
export function dedupeHaravanIframeWidgetSections(html: string): string {
  const seen = new Set<string>();
  let out = html ?? '';
  out = out.replace(new RegExp(NUMBERED_SECTION_SOURCE, 'g'), (full: string, idx: string) => {
    const key = `n:${idx}`;
    if (seen.has(key)) return '';
    seen.add(key);
    return full;
  });
  out = out.replace(new RegExp(LEGACY_SECTION_SOURCE, 'g'), (full: string) => {
    if (seen.has('legacy')) return '';
    seen.add('legacy');
    return full;
  });
  return out.replace(/\n{3,}/g, '\n\n').trimEnd();
}

export { pickDuplicatePlaceholderIndices } from './storefrontPlaceholderDedupe.js';
