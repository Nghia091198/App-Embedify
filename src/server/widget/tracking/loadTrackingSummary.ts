import {
  DEFAULT_SHOP_TIME_ZONE,
  TRACKING_TOP_LIMIT,
  type TrackingRange,
} from '../../../shared/constants/trackingReport.js';
import type { TrackingSummaryResponse } from '../../../shared/types/trackingReport.js';
import { listLatestContentTitles } from '../../db/widgetBlockHistory.js';
import { callWidgetEventsSummary } from '../../db/widgetEventsReport.js';
import { dashboardContentKey } from '../dashboard/buildDashboard.js';
import { getTrackingConfig } from './config.js';
import { productLabelDeps } from './report/labelDeps.js';
import { resolveProductLabels } from './report/productLabels.js';
import { EMPTY_TOTALS, parseSummaryPayload } from './report/summaryPayload.js';
import { resolveTrackingRange } from './report/timeRange.js';

interface LoadSummaryArgs {
  orgId: string;
  token: string;
  range: TrackingRange;
  now?: Date;
  timeZone?: string;
}

export async function loadTrackingSummary(args: LoadSummaryArgs): Promise<TrackingSummaryResponse> {
  const { orgId, token, range, now = new Date(), timeZone = DEFAULT_SHOP_TIME_ZONE } = args;
  const resolved = resolveTrackingRange({ range, now, timeZone });
  const base = {
    range,
    bucket: resolved.bucket,
    time_zone: timeZone,
    from: resolved.from.toISOString(),
    to: resolved.to.toISOString(),
  };

  if (!getTrackingConfig().enabled) {
    return {
      ...base,
      tracking_enabled: false,
      totals: EMPTY_TOTALS,
      previous: EMPTY_TOTALS,
      buckets: [],
      top_products: [],
      top_contents: [],
    };
  }

  const [currentRaw, previousRaw] = await Promise.all([
    callWidgetEventsSummary({
      orgId,
      from: resolved.from,
      to: resolved.to,
      timeZone,
      bucket: resolved.bucket,
      topLimit: TRACKING_TOP_LIMIT,
    }),
    callWidgetEventsSummary({
      orgId,
      from: resolved.previousFrom,
      to: resolved.previousTo,
      timeZone,
      bucket: resolved.bucket,
      topLimit: 0,
    }),
  ]);
  const current = parseSummaryPayload(currentRaw);
  const previous = parseSummaryPayload(previousRaw);

  const contentIds = [
    ...current.topProducts.flatMap((item) => (item.content_id ? [item.content_id] : [])),
    ...current.topContents.map((item) => item.content_id),
  ];
  const [labels, titles] = await Promise.all([
    resolveProductLabels(
      { orgId, token, productIds: current.topProducts.map((item) => item.product_id), contentIds },
      productLabelDeps,
    ),
    listLatestContentTitles(orgId, [...new Set(current.topContents.map((item) => item.content_id))]),
  ]);

  return {
    ...base,
    tracking_enabled: true,
    totals: current.totals,
    previous: previous.totals,
    buckets: current.buckets,
    top_products: current.topProducts.map((item) => {
      const label = labels.get(item.product_id);
      return {
        product_id: item.product_id,
        title: label?.title ?? null,
        image: label?.image ?? null,
        clicks: item.clicks,
        atc: item.atc,
      };
    }),
    top_contents: current.topContents.map((item) => ({
      content_type: item.content_type,
      content_id: item.content_id,
      title: titles.get(dashboardContentKey(item.content_type, item.content_id)) ?? null,
      clicks: item.clicks,
      atc: item.atc,
    })),
  };
}
