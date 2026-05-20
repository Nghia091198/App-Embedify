-- widget_config EAV → widget_config_v2 JSONB
-- Chạy trên Supabase SQL Editor theo thứ tự trong prompt-migrate-config-jsonb.md

-- Bước 1: tạo bảng
CREATE TABLE IF NOT EXISTS public.widget_config_v2 (
  org_id     text PRIMARY KEY,
  config     jsonb NOT NULL DEFAULT '{}',
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.widget_config_v2 DISABLE ROW LEVEL SECURITY;
GRANT ALL PRIVILEGES ON TABLE public.widget_config_v2 TO service_role;

-- Bước 2: migrate data
INSERT INTO public.widget_config_v2 (org_id, config)
SELECT
  org_id,
  jsonb_object_agg(key, to_jsonb(value)) AS config
FROM public.widget_config
WHERE deleted_at IS NULL
GROUP BY org_id
ON CONFLICT (org_id) DO UPDATE
  SET config     = EXCLUDED.config,
      updated_at = now();

-- Bước 3: verify
-- SELECT COUNT(*) AS orgs_migrated FROM public.widget_config_v2;
-- SELECT org_id, config, updated_at FROM public.widget_config_v2 LIMIT 5;
-- SELECT
--   (SELECT COUNT(DISTINCT org_id) FROM public.widget_config WHERE deleted_at IS NULL) AS old_orgs,
--   (SELECT COUNT(*) FROM public.widget_config_v2) AS new_orgs;

-- Bước 4 (sau deploy): ALTER TABLE public.widget_config RENAME TO widget_config_eav_backup;
-- DROP TABLE IF EXISTS public.haravan_profile_bindings;
