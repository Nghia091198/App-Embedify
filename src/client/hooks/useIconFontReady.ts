import { useSyncExternalStore } from 'react';

export const ICON_FONT_FAMILY = 'Material Symbols Rounded';
export const ICON_FONT_LOAD_TIMEOUT_MS = 6000;

const ICON_FONT_SPEC = `24px "${ICON_FONT_FAMILY}"`;
const ICON_FONT_STYLESHEET_SELECTOR = 'link[href*="Material+Symbols+Rounded"]';
const QUOTES_PATTERN = /["']/g;

type Listener = () => void;

let ready = false;
let started = false;
const listeners = new Set<Listener>();

function markReady(): void {
  if (ready) return;
  ready = true;
  for (const listener of listeners) listener();
}

function iconFaces(fonts: FontFaceSet): FontFace[] {
  const faces: FontFace[] = [];
  fonts.forEach((face) => {
    if (face.family.replace(QUOTES_PATTERN, '') === ICON_FONT_FAMILY) faces.push(face);
  });
  return faces;
}

function loadDeclaredFont(fonts: FontFaceSet): void {
  const faces = iconFaces(fonts);
  if (faces.length === 0 || faces.some((face) => face.status === 'loaded')) {
    markReady();
    return;
  }
  fonts.load(ICON_FONT_SPEC).then(markReady, markReady);
}

function start(): void {
  if (started) return;
  started = true;
  const fonts = typeof document === 'undefined' ? undefined : document.fonts;
  if (!fonts) {
    markReady();
    return;
  }
  const stylesheet = document.querySelector<HTMLLinkElement>(ICON_FONT_STYLESHEET_SELECTOR);
  if (!stylesheet) {
    markReady();
    return;
  }
  window.setTimeout(markReady, ICON_FONT_LOAD_TIMEOUT_MS);
  if (iconFaces(fonts).length > 0) {
    loadDeclaredFont(fonts);
    return;
  }
  stylesheet.addEventListener('load', () => loadDeclaredFont(fonts), { once: true });
  stylesheet.addEventListener('error', markReady, { once: true });
}

export function isIconFontReady(): boolean {
  start();
  return ready;
}

export function subscribeIconFont(listener: Listener): () => void {
  start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useIconFontReady(): boolean {
  return useSyncExternalStore(subscribeIconFont, isIconFontReady, () => true);
}
