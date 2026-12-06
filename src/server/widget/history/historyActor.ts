import {
  ACTOR_EMAIL_KEY_PREFIX,
  ACTOR_SUB_KEY_PREFIX,
  UNKNOWN_ACTOR_KEY,
} from '../../../shared/constants/history.js';
import type { HistoryActor } from '../../../shared/types/widget.js';
import type { HistoryActorRecord, HistoryUserFilter } from '../../db/widgetBlockHistory.js';

export function actorKeyOf(record: HistoryActorRecord): string {
  if (record.actor_sub) return `${ACTOR_SUB_KEY_PREFIX}${record.actor_sub}`;
  if (record.actor_email) return `${ACTOR_EMAIL_KEY_PREFIX}${record.actor_email}`;
  return UNKNOWN_ACTOR_KEY;
}

function isShopNameStoredAsActor(record: HistoryActorRecord, orgName: string | null | undefined): boolean {
  if (record.actor_sub || !record.actor_name || !orgName) return false;
  return record.actor_name.trim().toLowerCase() === orgName.trim().toLowerCase();
}

export function toHistoryActor(record: HistoryActorRecord, orgName: string | null | undefined): HistoryActor | null {
  const name = isShopNameStoredAsActor(record, orgName) ? null : record.actor_name;
  if (!record.actor_sub && !record.actor_email && !name) return null;
  return { key: actorKeyOf(record), name, email: record.actor_email };
}

export function collectActors(records: HistoryActorRecord[], orgName: string | null | undefined): HistoryActor[] {
  const byKey = new Map<string, HistoryActor>();
  for (const record of records) {
    const key = actorKeyOf(record);
    const actor = toHistoryActor(record, orgName) ?? { key, name: null, email: null };
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, actor);
      continue;
    }
    byKey.set(key, {
      key,
      name: existing.name ?? actor.name,
      email: existing.email ?? actor.email,
    });
  }
  return [...byKey.values()];
}

export function parseUserFilter(key: string | undefined): HistoryUserFilter | undefined {
  if (!key) return undefined;
  if (key === UNKNOWN_ACTOR_KEY) return { kind: 'unknown' };
  if (key.startsWith(ACTOR_SUB_KEY_PREFIX)) return { kind: 'sub', sub: key.slice(ACTOR_SUB_KEY_PREFIX.length) };
  if (key.startsWith(ACTOR_EMAIL_KEY_PREFIX)) return { kind: 'email', email: key.slice(ACTOR_EMAIL_KEY_PREFIX.length) };
  return undefined;
}
