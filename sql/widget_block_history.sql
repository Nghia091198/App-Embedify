-- Chạy trên Supabase nếu chưa apply migration
CREATE TABLE IF NOT EXISTS public.widget_block_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id text NOT NULL,
  content_type text NOT NULL,
  content_id text NOT NULL,
  content_title text NOT NULL DEFAULT '',
  action text NOT NULL CHECK (action IN ('added', 'removed', 'updated')),
  block_index integer NOT NULL,
  block_label text NOT NULL DEFAULT '',
  content_thumbnail text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS widget_block_history_org_created_idx
  ON public.widget_block_history (org_id, created_at DESC);

GRANT ALL ON TABLE public.widget_block_history TO service_role;
GRANT ALL ON TABLE public.widget_block_history TO postgres;

-- Sau khi tạo bảng mới: Supabase Dashboard → Settings → API → Reload schema (hoặc chờ vài phút)
