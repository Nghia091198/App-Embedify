import { useCallback, useState } from 'react';

export const ColorScheme = {
  Light: 'light',
  Dark: 'dark',
} as const;

export type ColorScheme = (typeof ColorScheme)[keyof typeof ColorScheme];

const COLOR_SCHEME_STORAGE_KEY = 'embedify-color-scheme';
const THEME_ATTRIBUTE = 'data-theme';

function readAppliedScheme(): ColorScheme {
  return document.documentElement.getAttribute(THEME_ATTRIBUTE) === ColorScheme.Dark ? ColorScheme.Dark : ColorScheme.Light;
}

function persistScheme(scheme: ColorScheme): void {
  try {
    window.localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, scheme);
  } catch {
    return;
  }
}

export function useColorScheme() {
  const [scheme, setScheme] = useState<ColorScheme>(readAppliedScheme);

  const toggle = useCallback(() => {
    const next = readAppliedScheme() === ColorScheme.Dark ? ColorScheme.Light : ColorScheme.Dark;
    document.documentElement.setAttribute(THEME_ATTRIBUTE, next);
    persistScheme(next);
    setScheme(next);
  }, []);

  return { scheme, toggle };
}
