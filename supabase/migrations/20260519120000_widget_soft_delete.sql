-- Soft delete cho widget data khi gỡ app (restore trong 30 ngày khi cài lại)
ALTER TABLE public.widget_blocks ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE public.widget_config ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE INDEX IF NOT EXISTS widget_blocks_org_active_idx
  ON public.widget_blocks (org_id, content_type, content_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS widget_config_org_active_idx
  ON public.widget_config (org_id)
  WHERE deleted_at IS NULL;
