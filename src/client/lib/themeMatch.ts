import type { RecommendedTheme } from '@/client/types/content';

export function themeKey(themeName: string): string {
  return themeName.trim().split(/\s+/)[0] ?? '';
}

function normalizeFamily(family: string | null | undefined): string {
  return (family ?? '').trim().toLowerCase();
}

export function isThemeInUse(theme: Pick<RecommendedTheme, 'family'>, declaredFamily: string | null | undefined): boolean {
  const expected = normalizeFamily(theme.family);
  return expected !== '' && expected === normalizeFamily(declaredFamily);
}
