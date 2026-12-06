import { base64UrlToUtf8, utf8ToBase64Url } from './base64url.js';

const CURSOR_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export interface HistoryCursor {
  createdAt: string;
  id: string;
}

export function encodeHistoryCursor(cursor: HistoryCursor): string {
  return utf8ToBase64Url(JSON.stringify({ t: cursor.createdAt, id: cursor.id }));
}

export function decodeHistoryCursor(raw: string): HistoryCursor | null {
  try {
    const parsed: unknown = JSON.parse(base64UrlToUtf8(raw));
    if (!parsed || typeof parsed !== 'object') return null;
    const { t, id } = parsed as Record<string, unknown>;
    if (typeof t !== 'string' || typeof id !== 'string' || !CURSOR_ID_PATTERN.test(id)) return null;
    const time = new Date(t);
    if (Number.isNaN(time.getTime())) return null;
    return { createdAt: time.toISOString(), id };
  } catch {
    return null;
  }
}
