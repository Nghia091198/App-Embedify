import { describe, expect, it } from 'vitest';
import {
  buildSeemoreSyncPlan,
  computeCollapsedContentStyle,
  inferCollapseThresholdPx,
  measureIframeAwareHostHeightPx,
  resolveCollapseThresholdPx,
  shouldApplySnippetHostCollapse,
  shouldShowSeemoreToggle,
} from './storefrontSeemoreSync.js';

describe('storefrontSeemoreSync', () => {
  it('đo theo iframe không theo placeholder', () => {
    const h = measureIframeAwareHostHeightPx({
      scrollHeightPx: 144,
      placeholderHeightsPx: [72, 72],
      iframeHeightsPx: [420],
    });
    expect(h).toBe(420);
    expect(shouldShowSeemoreToggle(h, 220)).toBe(true);
  });

  it('infer threshold từ max-height theme', () => {
    expect(inferCollapseThresholdPx([null, 220, undefined])).toBe(220);
    expect(inferCollapseThresholdPx([180])).toBe(180);
    expect(inferCollapseThresholdPx([null, 50])).toBe(null);
  });

  it('resolve threshold adaptive khi theme chưa set px', () => {
    expect(resolveCollapseThresholdPx(400, [null, 50])).toBe(192);
  });

  it('collapse style khi chưa mở', () => {
    expect(computeCollapsedContentStyle(220, false)).toEqual({
      heightPx: '220px',
      overflow: 'hidden',
    });
    expect(computeCollapsedContentStyle(220, true)).toBeNull();
  });

  it('không collapse host khi theme có toggle', () => {
    expect(shouldApplySnippetHostCollapse(true)).toBe(false);
    expect(shouldApplySnippetHostCollapse(false)).toBe(true);
    const plan = buildSeemoreSyncPlan({
      contentHeightPx: 500,
      thresholdCandidates: [220],
      hasThemeToggle: true,
      opened: false,
    });
    expect(plan.showToggle).toBe(true);
    expect(plan.applyHostCollapse).toBe(false);
    expect(plan.thresholdPx).toBe(220);
  });

  it('snippet collapse host khi không có toggle theme', () => {
    const plan = buildSeemoreSyncPlan({
      contentHeightPx: 500,
      thresholdCandidates: [220],
      hasThemeToggle: false,
      opened: false,
    });
    expect(plan.applyHostCollapse).toBe(true);
  });
});
