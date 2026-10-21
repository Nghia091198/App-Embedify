import { describe, expect, it } from 'vitest';
import { deriveFontFamilyFromImportUrl, resolveWidgetFontFamily } from '@/shared/lib/widgetFont';

describe('deriveFontFamilyFromImportUrl', () => {
  it('parses legacy css?family=Spectral', () => {
    expect(
      deriveFontFamilyFromImportUrl(
        'https://fonts.googleapis.com/css?family=Spectral&display=swap',
      ),
    ).toBe("'Spectral', system-ui, sans-serif");
  });

  it('parses css2 family with weights', () => {
    expect(
      deriveFontFamilyFromImportUrl(
        'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;600&display=swap',
      ),
    ).toBe("'Be Vietnam Pro', system-ui, sans-serif");
  });

  it('returns null for empty or invalid', () => {
    expect(deriveFontFamilyFromImportUrl('')).toBeNull();
    expect(deriveFontFamilyFromImportUrl('not-a-url')).toBeNull();
  });
});

describe('resolveWidgetFontFamily', () => {
  it('prefers explicit font_family', () => {
    expect(
      resolveWidgetFontFamily(
        'https://fonts.googleapis.com/css?family=Spectral&display=swap',
        "'DM Sans', sans-serif",
      ),
    ).toBe("'DM Sans', sans-serif");
  });

  it('falls back to derived from import url', () => {
    expect(
      resolveWidgetFontFamily(
        'https://fonts.googleapis.com/css?family=Spectral&display=swap',
        '',
      ),
    ).toBe("'Spectral', system-ui, sans-serif");
  });
});
