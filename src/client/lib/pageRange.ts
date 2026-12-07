export interface PageRange {
  from: number;
  to: number;
}

export function pageRange({ page, pageSize, itemCount }: { page: number; pageSize: number; itemCount: number }): PageRange | null {
  if (itemCount <= 0 || page < 1 || pageSize < 1) return null;
  const from = (page - 1) * pageSize + 1;
  return { from, to: from + itemCount - 1 };
}

export function pageNumbers(page: number, totalPages: number): Array<number | 'gap'> {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);
  const wanted = new Set([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...wanted].filter((value) => value >= 1 && value <= totalPages).sort((a, b) => a - b);
  const out: Array<number | 'gap'> = [];
  for (const value of sorted) {
    const previous = out[out.length - 1];
    if (typeof previous === 'number' && value - previous > 1) out.push('gap');
    out.push(value);
  }
  return out;
}

export function totalPagesOf(total: number, pageSize: number): number {
  return pageSize > 0 ? Math.max(1, Math.ceil(total / pageSize)) : 1;
}
