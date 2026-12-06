CREATE INDEX IF NOT EXISTS widget_events_occurred_idx ON public.widget_events (occurred_at);

CREATE INDEX IF NOT EXISTS widget_block_history_created_idx ON public.widget_block_history (created_at);

CREATE OR REPLACE FUNCTION public.purge_expired_widget_data(
  p_cutoff timestamptz,
  p_batch integer DEFAULT 5000
) RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  events_deleted integer;
  history_deleted integer;
BEGIN
  IF p_cutoff IS NULL OR p_batch IS NULL OR p_batch < 1 THEN
    RAISE EXCEPTION 'invalid purge arguments';
  END IF;

  WITH doomed AS (
    SELECT event_id
    FROM public.widget_events
    WHERE occurred_at < p_cutoff
    ORDER BY occurred_at
    LIMIT p_batch
  )
  DELETE FROM public.widget_events AS events
  USING doomed
  WHERE events.event_id = doomed.event_id;
  GET DIAGNOSTICS events_deleted = ROW_COUNT;

  WITH doomed AS (
    SELECT id
    FROM public.widget_block_history
    WHERE created_at < p_cutoff
    ORDER BY created_at
    LIMIT p_batch
  )
  DELETE FROM public.widget_block_history AS history
  USING doomed
  WHERE history.id = doomed.id;
  GET DIAGNOSTICS history_deleted = ROW_COUNT;

  RETURN jsonb_build_object('widget_events', events_deleted, 'widget_block_history', history_deleted);
END;
$$;

ALTER FUNCTION public.purge_expired_widget_data(timestamptz, integer) OWNER TO postgres;

REVOKE EXECUTE ON FUNCTION public.purge_expired_widget_data(timestamptz, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_widget_data(timestamptz, integer) TO service_role;
