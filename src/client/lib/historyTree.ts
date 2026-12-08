import { describeHistoryItem, type HistoryChangeLine } from '@/client/lib/historyDescribe';
import { requiresBlogId, type ContentType } from '@/shared/constants/contentType';
import type { HistoryActor, HistoryItem } from '@/shared/types/widget';

export const UNKNOWN_ACTOR_LABEL = 'Không rõ người sửa';

const WEEKDAY_LABELS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'] as const;

export interface HistoryRowView extends HistoryChangeLine {
  time: string;
  actorLabel: string;
  actorEmail: string | null;
}

export interface HistoryActorView {
  label: string;
  email: string | null;
}

export interface HistoryContentGroup {
  key: string;
  contentType: ContentType;
  contentId: string;
  blogId: string | null;
  title: string;
  canOpen: boolean;
  rows: HistoryRowView[];
  actors: HistoryActorView[];
}

export interface HistoryDayGroup {
  key: string;
  label: string;
  dateText: string | null;
  changeCount: number;
  contents: HistoryContentGroup[];
}

interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

interface BuildOptions {
  now?: Date;
  timeZone?: string;
}

function localParts(iso: string, timeZone: string | undefined): LocalParts | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  const values: Record<string, number> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') values[part.type] = Number(part.value);
  }
  return {
    year: values.year ?? 0,
    month: values.month ?? 0,
    day: values.day ?? 0,
    hour: values.hour ?? 0,
    minute: values.minute ?? 0,
  };
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function dayKeyOf(parts: LocalParts): string {
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

function dayNumber(parts: Pick<LocalParts, 'year' | 'month' | 'day'>): number {
  return Math.floor(Date.UTC(parts.year, parts.month - 1, parts.day) / 86_400_000);
}

export function formatDayDate(day: Pick<LocalParts, 'year' | 'month' | 'day'>): string {
  const weekday = WEEKDAY_LABELS[new Date(Date.UTC(day.year, day.month - 1, day.day)).getUTCDay()];
  return `${weekday}, ${pad(day.day)}/${pad(day.month)}/${day.year}`;
}

export function formatDayLabel(day: LocalParts, today: LocalParts): string {
  const diff = dayNumber(today) - dayNumber(day);
  if (diff === 0) return 'Hôm nay';
  if (diff === 1) return 'Hôm qua';
  const weekday = WEEKDAY_LABELS[new Date(Date.UTC(day.year, day.month - 1, day.day)).getUTCDay()];
  const date = `${pad(day.day)}/${pad(day.month)}`;
  return day.year === today.year ? `${weekday}, ${date}` : `${weekday}, ${date}/${day.year}`;
}

export function actorInitials(label: string): string {
  const words = label.replace(/@.*$/, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (words.length === 0) return '?';
  const first = words[0] ?? '';
  const last = words.length > 1 ? (words[words.length - 1] ?? '') : '';
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

function sameActor(a: HistoryActorView, b: HistoryActorView): boolean {
  return a.email && b.email ? a.email === b.email : a.label === b.label;
}

export function actorLabelOf(actor: HistoryActor | null): string {
  return actor?.name?.trim() || actor?.email?.trim() || UNKNOWN_ACTOR_LABEL;
}

export function canOpenContent(type: ContentType, blogId: string | null): boolean {
  return !requiresBlogId(type) || Boolean(blogId);
}

export function mergeHistoryItems(current: HistoryItem[], incoming: HistoryItem[]): HistoryItem[] {
  const seen = new Set(current.map((item) => item.id));
  return [...current, ...incoming.filter((item) => !seen.has(item.id))];
}

export function buildHistoryTree(items: HistoryItem[], options: BuildOptions = {}): HistoryDayGroup[] {
  const { now = new Date(), timeZone } = options;
  const today = localParts(now.toISOString(), timeZone);
  if (!today) return [];
  const days = new Map<string, HistoryDayGroup>();
  const contentIndex = new Map<string, HistoryContentGroup>();

  for (const item of items) {
    const parts = localParts(item.created_at, timeZone);
    if (!parts) continue;
    const dayKey = dayKeyOf(parts);
    let day = days.get(dayKey);
    if (!day) {
      const label = formatDayLabel(parts, today);
      const isRelative = dayNumber(today) - dayNumber(parts) <= 1;
      day = { key: dayKey, label, dateText: isRelative ? formatDayDate(parts) : null, changeCount: 0, contents: [] };
      days.set(dayKey, day);
    }
    const contentKey = `${dayKey}|${item.content_type}:${item.content_id}`;
    let content = contentIndex.get(contentKey);
    if (!content) {
      content = {
        key: contentKey,
        contentType: item.content_type,
        contentId: item.content_id,
        blogId: item.content_blog_id,
        title: item.content_title.trim() || 'Nội dung',
        canOpen: false,
        rows: [],
        actors: [],
      };
      contentIndex.set(contentKey, content);
      day.contents.push(content);
    }
    if (!content.blogId && item.content_blog_id) content.blogId = item.content_blog_id;
    content.canOpen = canOpenContent(content.contentType, content.blogId);
    const time = `${pad(parts.hour)}:${pad(parts.minute)}`;
    const actor: HistoryActorView = { label: actorLabelOf(item.actor), email: item.actor?.email ?? null };
    if (!content.actors.some((known) => sameActor(known, actor))) content.actors.push(actor);
    for (const line of describeHistoryItem(item)) {
      content.rows.push({
        ...line,
        time,
        actorLabel: actor.label,
        actorEmail: actor.email,
      });
      day.changeCount += 1;
    }
  }
  return [...days.values()];
}
