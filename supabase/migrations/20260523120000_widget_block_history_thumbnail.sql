ALTER TABLE public.widget_block_history
  ADD COLUMN IF NOT EXISTS content_thumbnail text;

GRANT ALL ON TABLE public.widget_block_history TO service_role;
