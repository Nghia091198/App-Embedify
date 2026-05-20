-- Chạy trong Supabase SQL Editor (đồng bộ supabase/migrations/20260519120000_widget_soft_delete.sql)
ALTER TABLE public.widget_blocks ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE public.widget_config ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
