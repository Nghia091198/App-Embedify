ALTER TABLE public.widget_blocks
  ADD COLUMN IF NOT EXISTS blog_id text;

COMMENT ON COLUMN public.widget_blocks.blog_id IS 'Haravan blog id — bắt buộc cho content_type=article (cleanup uninstall, API article).';
