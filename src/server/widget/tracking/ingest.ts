import { TRACK_OCCURRED_MAX_AGE_MS, TRACK_OCCURRED_MAX_AHEAD_MS } from '../../../shared/constants/tracking.js';
import type { TrackEvent } from '../../../shared/schemas/trackEvents.js';
import { insertWidgetEvents, type WidgetEventRow } from '../../db/widgetEvents.js';
import { installedOrgs, type InstalledOrgChecker } from './installedOrg.js';

export function clampOccurredAt(occurredAtMs: number, nowMs: number): number {
  const tooOld = occurredAtMs < nowMs - TRACK_OCCURRED_MAX_AGE_MS;
  const tooNew = occurredAtMs > nowMs + TRACK_OCCURRED_MAX_AHEAD_MS;
  return tooOld || tooNew ? nowMs : occurredAtMs;
}

export function toWidgetEventRow(event: TrackEvent, nowMs: number): WidgetEventRow {
  return {
    event_id: event.event_id,
    org_id: event.org_id,
    type: event.type,
    content_type: event.content_type,
    content_id: event.content_id,
    block_index: event.block_index,
    product_id: event.product_id,
    variant_id: event.variant_id ?? null,
    quantity: event.quantity ?? null,
    visitor_id: event.visitor_id,
    render_mode: event.render_mode,
    theme_family: event.theme_family ?? null,
    source: event.source,
    method: event.method,
    occurred_at: new Date(clampOccurredAt(event.occurred_at, nowMs)).toISOString(),
  };
}

interface IngestInput {
  events: readonly TrackEvent[];
  nowMs?: number;
  orgs?: InstalledOrgChecker;
}

export type IngestResult = { kind: 'stored'; stored: number } | { kind: 'no_installed_org' };

export async function ingestTrackEvents({ events, nowMs = Date.now(), orgs = installedOrgs }: IngestInput): Promise<IngestResult> {
  const orgIds = [...new Set(events.map((event) => event.org_id))];
  const installedFlags = await Promise.all(orgIds.map((orgId) => orgs.isInstalled(orgId)));
  const installed = new Set(orgIds.filter((_orgId, index) => installedFlags[index]));
  const accepted = events.filter((event) => installed.has(event.org_id));
  if (accepted.length === 0) return { kind: 'no_installed_org' };
  await insertWidgetEvents(accepted.map((event) => toWidgetEventRow(event, nowMs)));
  return { kind: 'stored', stored: accepted.length };
}
