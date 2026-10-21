/**
 * Suy ra `font-family` CSS từ URL import Google Fonts / CDN khi shop chỉ nhập link mà chưa điền tên font.
 */
export function deriveFontFamilyFromImportUrl(url: string): string | null {
  const raw = url.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    const families: string[] = [];
    parsed.searchParams.forEach((val, key) => {
      if (key !== 'family' && !key.startsWith('family')) return;
      const name = val.split(':')[0]?.replace(/\+/g, ' ').trim();
      if (name) families.push(name);
    });
    if (families.length === 0) return null;
    const quoted = families.map((f) => `'${f.replace(/'/g, '')}'`).join(', ');
    return `${quoted}, system-ui, sans-serif`;
  } catch {
    return null;
  }
}

/** `font_family` trong DB ưu tiên; nếu trống thì suy từ `font_import_url`. */
export function resolveWidgetFontFamily(fontImportUrl: string, fontFamily: string): string {
  const explicit = fontFamily.trim();
  if (explicit) return explicit;
  return deriveFontFamilyFromImportUrl(fontImportUrl) ?? '';
}
