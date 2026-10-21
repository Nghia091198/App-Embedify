/** Chuẩn hóa URL ảnh Haravan để `<img src>` load được. */
export function normalizeHaravanImageUrl(raw: string | null | undefined): string | null {
  const t = String(raw ?? '').trim();
  if (!t) return null;
  if (t.startsWith('//')) return `https:${t}`;
  if (/^https?:\/\//i.test(t)) return t;
  return null;
}
