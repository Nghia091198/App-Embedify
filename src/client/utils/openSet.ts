export function toggleOpen<T>(open: ReadonlySet<T>, id: T): ReadonlySet<T> {
  const next = new Set(open);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

export function ensureOpen<T>(open: ReadonlySet<T>, id: T | null): ReadonlySet<T> {
  if (id === null || open.has(id)) return open;
  return new Set(open).add(id);
}

export function initialOpen<T>(id: T | null): ReadonlySet<T> {
  return id === null ? new Set<T>() : new Set<T>([id]);
}
