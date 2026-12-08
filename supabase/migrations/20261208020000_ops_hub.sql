CREATE TABLE IF NOT EXISTS public.shop_installs (
  org_id text PRIMARY KEY,
  shop_name text,
  shop_domain text,
  primary_domain text,
  owner_email text,
  tags text[] NOT NULL DEFAULT '{}',
  installed_at timestamptz NOT NULL DEFAULT now(),
  uninstalled_at timestamptz,
  reinstall_count integer NOT NULL DEFAULT 0,
  last_active_at timestamptz,
  locked_at timestamptz,
  lock_reason text,
  trial_ends_override timestamptz,
  comped boolean NOT NULL DEFAULT false,
  comped_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.shop_installs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.shop_installs FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.shop_installs TO service_role;

INSERT INTO public.shop_installs (org_id, shop_name, shop_domain, owner_email, installed_at, last_active_at)
SELECT DISTINCT ON (s.orgid)
  s.orgid,
  s.orgname,
  NULLIF(s.shop_info ->> 'shop_domain', ''),
  CASE
    WHEN s.user_email IS NOT NULL AND s.user_email !~* '(@s-[0-9]+\.haravan\.com$|^app-services-)' THEN s.user_email
    WHEN (s.shop_info ->> 'email') !~* '(@s-[0-9]+\.haravan\.com$|^app-services-)' THEN s.shop_info ->> 'email'
    ELSE NULL
  END,
  COALESCE(t.trial_started_at, s.created_at),
  s.updated_at
FROM public.haravan_sessions s
LEFT JOIN public.shop_trials t ON t.org_id = s.orgid
WHERE s.orgid IS NOT NULL
ORDER BY s.orgid, s.updated_at DESC
ON CONFLICT (org_id) DO NOTHING;

INSERT INTO public.shop_installs (org_id, installed_at, uninstalled_at)
SELECT t.org_id, t.trial_started_at, now()
FROM public.shop_trials t
ON CONFLICT (org_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.ops_outbox (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id uuid NOT NULL UNIQUE,
  type text NOT NULL,
  org_id text,
  payload jsonb NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_error text
);

CREATE INDEX IF NOT EXISTS ops_outbox_due_idx ON public.ops_outbox (next_attempt_at) WHERE sent_at IS NULL;

ALTER TABLE public.ops_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ops_outbox FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.ops_outbox TO service_role;

CREATE TABLE IF NOT EXISTS public.ops_commands (
  command_id text PRIMARY KEY,
  type text NOT NULL,
  org_id text,
  received_at timestamptz NOT NULL DEFAULT now(),
  result jsonb
);

ALTER TABLE public.ops_commands ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ops_commands FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.ops_commands TO service_role;

CREATE TABLE IF NOT EXISTS public.feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id text NOT NULL,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'waiting_reply' CHECK (status IN ('waiting_reply', 'in_progress', 'awaiting_shop_confirm', 'confirmed')),
  shop_unread boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS feedback_org_updated_idx ON public.feedback (org_id, updated_at DESC);

ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.feedback FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.feedback TO service_role;
