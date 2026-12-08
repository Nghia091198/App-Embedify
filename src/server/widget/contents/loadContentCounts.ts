import { CONTENT_TYPES, type ContentType } from '../../../shared/constants/contentType.js';
import type { AdminContentCountsResponse, ContentCountsEntry } from '../../../shared/types/adminApi.js';
import { listDistinctConfiguredContentKeys } from '../../db/widgetBlocksConfigured.js';
import { countHaravanContents } from '../../haravan/services/contentCounts.js';
import { cachedContentTotals } from './contentTotalsCache.js';
import { DatabaseUnavailableError } from './loadAdminContentList.js';

async function configuredCounts(orgId: string): Promise<Record<ContentType, number>> {
  try {
    const lists = await Promise.all(CONTENT_TYPES.map((type) => listDistinctConfiguredContentKeys(orgId, type)));
    return Object.fromEntries(CONTENT_TYPES.map((type, index) => [type, lists[index]?.length ?? 0])) as Record<ContentType, number>;
  } catch (err) {
    throw new DatabaseUnavailableError('database query failed', { cause: err });
  }
}

export async function loadContentCounts({ orgId, token }: { orgId: string; token: string }): Promise<AdminContentCountsResponse> {
  const [configured, totals] = await Promise.all([
    configuredCounts(orgId),
    cachedContentTotals(orgId, () => countHaravanContents(token)).catch(() => null),
  ]);
  const entry = (type: ContentType): ContentCountsEntry => ({
    total: totals?.[type] ?? null,
    configured: configured[type],
  });
  return Object.fromEntries(CONTENT_TYPES.map((type) => [type, entry(type)])) as AdminContentCountsResponse;
}
