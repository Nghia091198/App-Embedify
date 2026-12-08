CREATE TABLE IF NOT EXISTS public.support_threads (
  org_id text PRIMARY KEY,
  telegram_topic_id bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS support_threads_topic_idx ON public.support_threads (telegram_topic_id);

ALTER TABLE public.support_threads ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.support_threads FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.support_threads TO service_role;
