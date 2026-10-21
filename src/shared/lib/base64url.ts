/**
 * base64url (RFC 4648 §5, không padding) cho chuỗi UTF-8 — chạy được cả trình duyệt lẫn Node,
 * cho kết quả giống hệt `Buffer.from(s, 'utf8').toString('base64url')`.
 * Dùng cho payload comment embed `wg:embed:v1:` đã nằm trong body_html của các shop — KHÔNG đổi định dạng.
 */

export function utf8ToBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Ném lỗi nếu chuỗi không phải base64/base64url hợp lệ (caller tự try/catch). */
export function base64UrlToUtf8(encoded: string): string {
  let s = encoded.trim().replace(/-/g, '+').replace(/_/g, '/');
  s += '='.repeat((4 - (s.length % 4)) % 4);
  const binary = atob(s);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}
