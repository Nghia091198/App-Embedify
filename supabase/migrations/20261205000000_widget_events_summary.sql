CREATE OR REPLACE FUNCTION public.widget_events_summary(
  p_org_id text,
  p_from timestamptz,
  p_to timestamptz,
  p_time_zone text,
  p_bucket text,
  p_top_limit integer DEFAULT 5
) RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  WITH params AS (
    SELECT
      CASE WHEN p_bucket IN ('hour', 'day', 'week') THEN p_bucket END AS bucket,
      ('1 ' || p_bucket)::interval AS bucket_step
  ),
  scoped AS (
    SELECT type, product_id, content_type, content_id, occurred_at
    FROM public.widget_events
    WHERE org_id = p_org_id
      AND occurred_at >= p_from
      AND occurred_at < p_to
  ),
  totals AS (
    SELECT
      count(*) FILTER (WHERE type = 'product_click') AS clicks,
      count(*) FILTER (WHERE type = 'atc_direct') AS atc_direct,
      count(*) FILTER (WHERE type = 'atc_assisted') AS atc_assisted
    FROM scoped
  ),
  series AS (
    SELECT generate_series(
      date_trunc(params.bucket, p_from AT TIME ZONE p_time_zone),
      date_trunc(params.bucket, (p_to - interval '1 microsecond') AT TIME ZONE p_time_zone),
      params.bucket_step
    ) AS local_start
    FROM params
  ),
  grouped AS (
    SELECT
      date_trunc(params.bucket, scoped.occurred_at AT TIME ZONE p_time_zone) AS local_start,
      count(*) FILTER (WHERE scoped.type = 'product_click') AS clicks,
      count(*) FILTER (WHERE scoped.type = 'atc_direct') AS atc_direct,
      count(*) FILTER (WHERE scoped.type = 'atc_assisted') AS atc_assisted
    FROM scoped
    CROSS JOIN params
    GROUP BY 1
  ),
  buckets AS (
    SELECT coalesce(
      jsonb_agg(
        jsonb_build_object(
          'key', to_char(series.local_start, 'YYYY-MM-DD"T"HH24:MI:SS'),
          'clicks', coalesce(grouped.clicks, 0),
          'atc_direct', coalesce(grouped.atc_direct, 0),
          'atc_assisted', coalesce(grouped.atc_assisted, 0)
        )
        ORDER BY series.local_start
      ),
      '[]'::jsonb
    ) AS items
    FROM series
    LEFT JOIN grouped ON grouped.local_start = series.local_start
  ),
  top_products AS (
    SELECT coalesce(jsonb_agg(to_jsonb(ranked) ORDER BY ranked.atc DESC, ranked.clicks DESC, ranked.product_id), '[]'::jsonb) AS items
    FROM (
      SELECT
        product_id,
        count(*) FILTER (WHERE type = 'product_click') AS clicks,
        count(*) FILTER (WHERE type IN ('atc_direct', 'atc_assisted')) AS atc,
        (array_agg(content_type ORDER BY occurred_at DESC))[1] AS content_type,
        (array_agg(content_id ORDER BY occurred_at DESC))[1] AS content_id
      FROM scoped
      GROUP BY product_id
      HAVING count(*) FILTER (WHERE type IN ('atc_direct', 'atc_assisted')) > 0
      ORDER BY atc DESC, clicks DESC, product_id
      LIMIT greatest(p_top_limit, 0)
    ) AS ranked
  ),
  top_contents AS (
    SELECT coalesce(jsonb_agg(to_jsonb(ranked) ORDER BY ranked.atc DESC, ranked.clicks DESC, ranked.content_type, ranked.content_id), '[]'::jsonb) AS items
    FROM (
      SELECT
        content_type,
        content_id,
        count(*) FILTER (WHERE type = 'product_click') AS clicks,
        count(*) FILTER (WHERE type IN ('atc_direct', 'atc_assisted')) AS atc
      FROM scoped
      GROUP BY content_type, content_id
      HAVING count(*) FILTER (WHERE type IN ('atc_direct', 'atc_assisted')) > 0
      ORDER BY atc DESC, clicks DESC, content_type, content_id
      LIMIT greatest(p_top_limit, 0)
    ) AS ranked
  )
  SELECT jsonb_build_object(
    'totals', (SELECT to_jsonb(totals) FROM totals),
    'buckets', (SELECT items FROM buckets),
    'top_products', (SELECT items FROM top_products),
    'top_contents', (SELECT items FROM top_contents)
  )
  FROM params
  WHERE params.bucket IS NOT NULL
$$;

ALTER FUNCTION public.widget_events_summary(text, timestamptz, timestamptz, text, text, integer) OWNER TO postgres;

REVOKE EXECUTE ON FUNCTION public.widget_events_summary(text, timestamptz, timestamptz, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.widget_events_summary(text, timestamptz, timestamptz, text, text, integer) TO service_role;

REVOKE EXECUTE ON FUNCTION public.plan_block_usage(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.plan_block_usage(text) TO service_role;
