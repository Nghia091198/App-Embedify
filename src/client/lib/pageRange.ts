export interface PageRange {
  from: number;
  to: number;
}

export function pageRange({ page, pageSize, itemCount }: { page: number; pageSize: number; itemCount: number }): PageRange | null {
  if (itemCount <= 0 || page < 1 || pageSize < 1) return null;
  const from = (page - 1) * pageSize + 1;
  return { from, to: from + itemCount - 1 };
}
