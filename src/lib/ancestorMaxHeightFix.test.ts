import { describe, expect, it } from 'vitest';
import {
  isScrollLockRiskElement,
  shouldRelaxAncestorMaxHeight,
  shouldRelaxAncestorOverflowHidden,
} from './ancestorMaxHeightFix.js';

describe('ancestorMaxHeightFix', () => {
  it('shouldRelaxAncestorMaxHeight', () => {
    expect(shouldRelaxAncestorMaxHeight(220, 400)).toBe(true);
    expect(shouldRelaxAncestorMaxHeight(500, 400)).toBe(false);
  });

  it('không relax overflow trên html/body', () => {
    expect(shouldRelaxAncestorOverflowHidden(100, 400, 60, 'BODY')).toBe(false);
    expect(shouldRelaxAncestorOverflowHidden(100, 400, 60, 'div')).toBe(true);
  });

  it('isScrollLockRiskElement', () => {
    expect(isScrollLockRiskElement('html')).toBe(true);
    expect(isScrollLockRiskElement('section')).toBe(false);
  });
});
