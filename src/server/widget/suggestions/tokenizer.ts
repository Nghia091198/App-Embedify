export interface Token {
  raw: string;
  key: string;
}

const SEGMENT_BREAK = /[^\p{L}\p{M}\p{N}\p{Zs}-]+/u;
const TOKEN_SEPARATOR = /[\p{Zs}-]+/u;
const BLOCK_TAGS = /<\/?(?:p|br|div|li|ul|ol|h[1-6]|tr|td|th|table|blockquote|section|article|figure|figcaption|header|footer|hr)\b[^>]*>/gi;
const NON_CONTENT_BLOCKS = /<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi;
const HTML_ENTITY = /&[a-z#0-9]+;/gi;
const HTML_TAG = /<[^>]*>/g;
const SEGMENT_MARK = '\n';

export function normalizeVietnamese(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export function tokenizeNormalized(text: string): string[] {
  return normalizeVietnamese(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

export function stripHtml(html: string): string {
  return html
    .replace(NON_CONTENT_BLOCKS, SEGMENT_MARK)
    .replace(BLOCK_TAGS, SEGMENT_MARK)
    .replace(HTML_TAG, ' ')
    .replace(HTML_ENTITY, ' ');
}

export function tokenizeSegments(text: string): Token[][] {
  const segments: Token[][] = [];
  for (const part of text.normalize('NFC').split(SEGMENT_BREAK)) {
    const tokens: Token[] = [];
    for (const piece of part.split(TOKEN_SEPARATOR)) {
      if (!piece) continue;
      tokens.push({ raw: piece.toLowerCase(), key: normalizeVietnamese(piece) });
    }
    if (tokens.length > 0) segments.push(tokens);
  }
  return segments;
}

export function segmentKeys(text: string): string[][] {
  return tokenizeSegments(text).map((segment) => segment.map((token) => token.key));
}
