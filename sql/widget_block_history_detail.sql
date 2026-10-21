-- Chi tiết SP + người thực hiện (chạy sau widget_block_history.sql)
ALTER TABLE public.widget_block_history
  ADD COLUMN IF NOT EXISTS actor_name text,
  ADD COLUMN IF NOT EXISTS actor_email text,
  ADD COLUMN IF NOT EXISTS detail jsonb NOT NULL DEFAULT '[]'::jsonb;
