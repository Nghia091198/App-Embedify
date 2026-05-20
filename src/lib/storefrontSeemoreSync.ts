/** Đo chiều cao host: scrollHeight trừ placeholder + tổng iframe. */
export function measureIframeAwareHostHeightPx(args: {
  scrollHeightPx: number;
  placeholderHeightsPx: number[];
  iframeHeightsPx: number[];
}): number {
  const phSum = args.placeholderHeightsPx.reduce((a, b) => a + Math.max(0, b | 0), 0);
  const iframeSum = args.iframeHeightsPx.reduce((a, b) => a + Math.max(0, b | 0), 0);
  const base = Math.max(0, args.scrollHeightPx | 0);
  return Math.max(Math.max(0, base - phSum) + iframeSum, iframeSum);
}

/** Có hiện nút seemore / xem thêm. */
export function shouldShowSeemoreToggle(contentHeightPx: number, collapseThresholdPx: number): boolean {
  if (!Number.isFinite(collapseThresholdPx) || collapseThresholdPx <= 0) return false;
  return contentHeightPx > collapseThresholdPx;
}

/**
 * Suy ngưỡng collapse từ style theme đã áp (không hardcode 220).
 * Ưu tiên: captured max-height → inline height → computed height/maxHeight hợp lệ.
 */
export function inferCollapseThresholdPx(candidates: Array<number | null | undefined>): number | null {
  for (const raw of candidates) {
    const n = typeof raw === 'number' ? raw : NaN;
    if (Number.isFinite(n) && n >= 80 && n <= 800) return Math.round(n);
  }
  return null;
}

/** Suy ngưỡng từ style theme; không có thì ước ~48% chiều cao thật (không cố định 220). */
export function resolveCollapseThresholdPx(
  contentHeightPx: number,
  candidates: Array<number | null | undefined>,
): number {
  const inferred = inferCollapseThresholdPx(candidates);
  if (inferred != null) return inferred;
  return Math.min(600, Math.max(120, Math.round(contentHeightPx * 0.48)));
}

export type CollapsedContentStyle = {
  heightPx: string;
  overflow: string;
};

export function computeCollapsedContentStyle(
  collapseThresholdPx: number,
  opened: boolean,
): CollapsedContentStyle | null {
  if (opened) return null;
  return {
    heightPx: `${collapseThresholdPx}px`,
    overflow: 'hidden',
  };
}

/**
 * Snippet không tự set height/overflow lên host khi theme đã có toggle seemore
 * (tránh đè logic theme + khoá scroll trang).
 */
export function shouldApplySnippetHostCollapse(hasThemeToggle: boolean): boolean {
  return !hasThemeToggle;
}

export type SeemoreSyncPlan = {
  showToggle: boolean;
  applyHostCollapse: boolean;
  thresholdPx: number;
};

export function buildSeemoreSyncPlan(args: {
  contentHeightPx: number;
  thresholdCandidates: Array<number | null | undefined>;
  hasThemeToggle: boolean;
  opened: boolean;
}): SeemoreSyncPlan {
  const thresholdPx = resolveCollapseThresholdPx(args.contentHeightPx, args.thresholdCandidates);
  const showToggle = shouldShowSeemoreToggle(args.contentHeightPx, thresholdPx);
  const applyHostCollapse =
    showToggle && !args.opened && shouldApplySnippetHostCollapse(args.hasThemeToggle);
  return { showToggle, applyHostCollapse, thresholdPx };
}

/** Class/id gợi ý vùng mô tả SP (heuristic chung). */
export function nodeLooksLikeDescriptionHost(className: string, id: string, itemprop: string | null): boolean {
  if (itemprop === 'description') return true;
  if (/description|product-detail|product_detail|product-content|expandable|prose|rte/i.test(className)) {
    return true;
  }
  if (/description|product-detail/i.test(id)) return true;
  return false;
}

/** Selector toggle seemore phổ biến (không gắn một theme). */
export const SEEMORE_TOGGLE_QUERY =
  '.expandable-content_toggle, .js_expandable_content, [class*="viewmore"], [class*="view-more"], [class*="view_more"], [class*="seemore"], [class*="see-more"], a[class*="expand"], button[class*="expand"]';
