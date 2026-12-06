ALTER TABLE public.widget_events DROP CONSTRAINT IF EXISTS widget_events_method_check;

ALTER TABLE public.widget_events
  ADD CONSTRAINT widget_events_method_check
  CHECK (method = ANY (ARRAY['direct'::text, 'cart_diff'::text, 'form_submit'::text, 'cart_event'::text]));
