/**
 * Điểm chèn block theo đoạn văn: `after_p_N` = ngay sau thẻ `</p>` thứ N (1-indexed) trong body đã chuẩn hoá
 * (prepareBodyForPlacement). Server (chèn vào body_html) và admin (preview, dropdown, kéo thả) đều dùng file này
 * → vị trí trong preview luôn khớp vị trí thật trên shop.
 * Hàm thuần, không import — dùng được ở cả server lẫn trình duyệt.
 */

export const POSITION_START = 'start';
export const POSITION_END = 'end';
const AFTER_PARAGRAPH_PREFIX = 'after_p_';

export const afterParagraph = (n: number): string => `${AFTER_PARAGRAPH_PREFIX}${n}`;

/** `after_p_N` → N; không phải dạng này / N không hợp lệ → null. */
export function paragraphNumberOf(position: string): number | null {
  if (typeof position !== 'string' || !position.startsWith(AFTER_PARAGRAPH_PREFIX)) return null;
  const n = parseInt(position.slice(AFTER_PARAGRAPH_PREFIX.length), 10);
  return Number.isFinite(n) && n >= 1 ? n : null;
}

const PARAGRAPH_END_RE = /<\/p\s*>/gi;
const PARAGRAPH_OPEN_RE = /<p\b[^>]*>/gi;

/** Offset NGAY SAU mỗi `</p>`, theo thứ tự. Phần tử [N-1] là điểm chèn của `after_p_N`. */
export function paragraphEndOffsets(html: string): number[] {
  const offsets: number[] = [];
  for (const m of (html ?? '').matchAll(PARAGRAPH_END_RE)) offsets.push(m.index + m[0].length);
  return offsets;
}

const EXCERPT_MAX_CHARS = 48;

function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function truncate(text: string): string {
  return text.length > EXCERPT_MAX_CHARS ? `${text.slice(0, EXCERPT_MAX_CHARS).trimEnd()}…` : text;
}

export interface ParagraphSlot {
  /** Giá trị lưu vào block.position. */
  position: string;
  /** Số thứ tự đoạn (1-indexed). */
  n: number;
  /** Đầu đoạn văn (đã bỏ thẻ) — rỗng với đoạn trống. */
  excerpt: string;
}

/** Mỗi đoạn văn kèm trích đoạn — để merchant chọn vị trí theo nội dung thay vì tự đếm. */
export function paragraphSlots(html: string): ParagraphSlot[] {
  const source = html ?? '';
  const opens = [...source.matchAll(PARAGRAPH_OPEN_RE)].map((m) => ({ start: m.index, end: m.index + m[0].length }));
  return [...source.matchAll(PARAGRAPH_END_RE)].map((m, i) => {
    const closeAt = m.index;
    const open = opens.filter((o) => o.end <= closeAt).pop();
    const inner = open ? source.slice(open.end, closeAt) : '';
    return { position: afterParagraph(i + 1), n: i + 1, excerpt: truncate(plainText(inner)) };
  });
}

/** Mọi vị trí hợp lệ theo thứ tự trong bài: đầu bài, sau từng đoạn, cuối bài. */
export function orderedPositions(html: string): string[] {
  return [POSITION_START, ...paragraphEndOffsets(html).map((_, i) => afterParagraph(i + 1)), POSITION_END];
}

/**
 * Chèn `marker(position)` vào MỌI vị trí đặt block được: đầu bài, sau từng `</p>`, cuối bài.
 * Dùng cho preview: khe thả nằm đúng chỗ server sẽ chèn, kể cả khi đoạn văn lồng trong div / bảng.
 */
export function insertPositionMarkers(html: string, marker: (position: string) => string): string {
  const source = html ?? '';
  const offsets = paragraphEndOffsets(source);
  let out = '';
  let last = 0;
  offsets.forEach((offset, i) => {
    out += source.slice(last, offset) + marker(afterParagraph(i + 1));
    last = offset;
  });
  out += source.slice(last);
  return `${marker(POSITION_START)}${out}${marker(POSITION_END)}`;
}
