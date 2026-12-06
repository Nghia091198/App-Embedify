import { type ContentType, isContentType } from '../../../../shared/constants/contentType.js';
import type { TrackingBucketItem, TrackingTotals } from '../../../../shared/types/trackingReport.js';

export interface RawTopProduct {
  product_id: string;
  clicks: number;
  atc: number;
  content_type: ContentType | null;
  content_id: string | null;
}

export interface RawTopContent {
  content_type: ContentType;
  content_id: string;
  clicks: number;
  atc: number;
}

export interface SummaryPayload {
  totals: TrackingTotals;
  buckets: TrackingBucketItem[];
  topProducts: RawTopProduct[];
  topContents: RawTopContent[];
}

export const EMPTY_TOTALS: TrackingTotals = { clicks: 0, atc_direct: 0, atc_assisted: 0 };

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function asList(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.map(asRecord).filter((item): item is Record<string, unknown> => item !== null);
}

function countOf(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.trunc(n) : 0;
}

function idOf(value: unknown): string | null {
  if (typeof value === 'string' && value !== '') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

function totalsOf(value: unknown): TrackingTotals {
  const source = asRecord(value);
  return {
    clicks: countOf(source?.clicks),
    atc_direct: countOf(source?.atc_direct),
    atc_assisted: countOf(source?.atc_assisted),
  };
}

export function parseSummaryPayload(raw: unknown): SummaryPayload {
  const source = asRecord(raw);
  const buckets: TrackingBucketItem[] = [];
  for (const item of asList(source?.buckets)) {
    const key = idOf(item.key);
    if (key) buckets.push({ key, ...totalsOf(item) });
  }
  const topProducts: RawTopProduct[] = [];
  for (const item of asList(source?.top_products)) {
    const productId = idOf(item.product_id);
    if (!productId) continue;
    topProducts.push({
      product_id: productId,
      clicks: countOf(item.clicks),
      atc: countOf(item.atc),
      content_type: isContentType(item.content_type) ? item.content_type : null,
      content_id: idOf(item.content_id),
    });
  }
  const topContents: RawTopContent[] = [];
  for (const item of asList(source?.top_contents)) {
    const contentId = idOf(item.content_id);
    if (!contentId || !isContentType(item.content_type)) continue;
    topContents.push({
      content_type: item.content_type,
      content_id: contentId,
      clicks: countOf(item.clicks),
      atc: countOf(item.atc),
    });
  }
  return { totals: totalsOf(source?.totals), buckets, topProducts, topContents };
}
