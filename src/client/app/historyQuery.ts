import { parseContentType, type ContentType } from '@/shared/constants/contentType';
import {
  DEFAULT_HISTORY_RANGE,
  HISTORY_USER_KEY_MAX_LENGTH,
  HISTORY_USER_KEY_PATTERN,
  HistoryRange,
} from '@/shared/constants/history';

export const HistoryParam = {
  Type: 'type',
  User: 'user',
  Range: 'range',
} as const;

export const HISTORY_PARAMS: readonly string[] = Object.values(HistoryParam);

export interface HistoryFilter {
  type: ContentType | undefined;
  user: string | undefined;
  range: HistoryRange;
}

export const DEFAULT_HISTORY_FILTER: HistoryFilter = { type: undefined, user: undefined, range: DEFAULT_HISTORY_RANGE };

const RANGES: readonly string[] = Object.values(HistoryRange);

function parseRange(raw: string | null): HistoryRange {
  const value = raw?.trim() ?? '';
  return RANGES.includes(value) ? (value as HistoryRange) : DEFAULT_HISTORY_RANGE;
}

function parseUser(raw: string | null): string | undefined {
  const value = raw?.trim() ?? '';
  if (!value || value.length > HISTORY_USER_KEY_MAX_LENGTH) return undefined;
  return HISTORY_USER_KEY_PATTERN.test(value) ? value : undefined;
}

export function parseHistoryQuery(search: string): HistoryFilter {
  const qs = new URLSearchParams(search || '');
  return {
    type: parseContentType(qs.get(HistoryParam.Type)) ?? undefined,
    user: parseUser(qs.get(HistoryParam.User)),
    range: parseRange(qs.get(HistoryParam.Range)),
  };
}

function setOrDelete(qs: URLSearchParams, key: string, value: string | null): void {
  if (value === null) qs.delete(key);
  else qs.set(key, value);
}

export function applyHistoryQuery(search: string, filter: HistoryFilter): string {
  const qs = new URLSearchParams(search || '');
  setOrDelete(qs, HistoryParam.Type, filter.type ?? null);
  setOrDelete(qs, HistoryParam.User, filter.user ?? null);
  setOrDelete(qs, HistoryParam.Range, filter.range === DEFAULT_HISTORY_RANGE ? null : filter.range);
  const out = qs.toString();
  return out ? `?${out}` : '';
}

export function isCanonicalHistorySearch(search: string): boolean {
  const canonical = applyHistoryQuery(search, parseHistoryQuery(search));
  const current = new URLSearchParams(search || '').toString();
  return canonical === (current ? `?${current}` : '');
}

export function hasActiveHistoryFilter(filter: HistoryFilter): boolean {
  return filter.type !== undefined || filter.user !== undefined || filter.range !== DEFAULT_HISTORY_RANGE;
}
