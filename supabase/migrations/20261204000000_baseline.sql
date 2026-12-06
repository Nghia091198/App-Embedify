SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;



CREATE OR REPLACE FUNCTION "public"."plan_block_usage"("p_org_id" "text") RETURNS TABLE("contents_with_blocks" bigint, "max_blocks_in_content" bigint, "max_products_in_block" bigint)
    LANGUAGE "sql" STABLE
    AS $$
  with active_blocks as (
    select
      content_type,
      content_id,
      case jsonb_typeof(to_jsonb(product_ids))
        when 'array' then jsonb_array_length(to_jsonb(product_ids))
        else 0
      end as product_count
    from public.widget_blocks
    where org_id = p_org_id
      and deleted_at is null
  ),
  per_content as (
    select content_type, content_id, count(*) as block_count
    from active_blocks
    group by content_type, content_id
  )
  select
    (select count(*) from per_content),
    coalesce((select max(block_count) from per_content), 0),
    coalesce((select max(product_count) from active_blocks), 0)
$$;


ALTER FUNCTION "public"."plan_block_usage"("p_org_id" "text") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."haravan_oauth_states" (
    "state" "text" NOT NULL,
    "nonce" "text" NOT NULL,
    "expires_at" timestamp with time zone NOT NULL
);


ALTER TABLE "public"."haravan_oauth_states" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."haravan_sessions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_sub" "text" NOT NULL,
    "user_email" "text",
    "user_name" "text",
    "orgid" "text",
    "orgname" "text",
    "access_token" "text" NOT NULL,
    "id_token" "text",
    "refresh_token" "text",
    "token_expires_at" timestamp with time zone NOT NULL,
    "scope" "text",
    "shop_info" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."haravan_sessions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."shop_subscriptions" (
    "org_id" "text" NOT NULL,
    "plan" "text" DEFAULT 'free'::"text" NOT NULL,
    "status" "text" DEFAULT 'active'::"text" NOT NULL,
    "paid_at" timestamp with time zone,
    "expires_at" timestamp with time zone,
    "haravan_charge_id" "text",
    "raw_payload" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."shop_subscriptions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."shop_trials" (
    "org_id" "text" NOT NULL,
    "trial_started_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."shop_trials" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."widget_block_history" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "org_id" "text" NOT NULL,
    "content_type" "text" NOT NULL,
    "content_id" "text" NOT NULL,
    "content_title" "text" DEFAULT ''::"text" NOT NULL,
    "action" "text" NOT NULL,
    "block_index" integer NOT NULL,
    "block_label" "text" DEFAULT ''::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "actor_name" "text",
    "actor_email" "text",
    "detail" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "actor_sub" "text",
    "content_blog_id" "text",
    CONSTRAINT "widget_block_history_action_check" CHECK (("action" = ANY (ARRAY['added'::"text", 'removed'::"text", 'updated'::"text"])))
);


ALTER TABLE "public"."widget_block_history" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."widget_blocks" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "org_id" "text" NOT NULL,
    "content_type" "text" NOT NULL,
    "content_id" "text" NOT NULL,
    "block_index" integer DEFAULT 0 NOT NULL,
    "title" "text",
    "position" "text" DEFAULT 'end'::"text" NOT NULL,
    "display_type" "text" DEFAULT 'grid'::"text" NOT NULL,
    "grid_desktop_cols" integer DEFAULT 4 NOT NULL,
    "grid_mobile_cols" integer DEFAULT 2 NOT NULL,
    "slider_desktop_count" numeric DEFAULT 4 NOT NULL,
    "slider_mobile_count" numeric DEFAULT 1.5 NOT NULL,
    "product_ids" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "products_cache" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "grid_gap_px" integer DEFAULT 12 NOT NULL,
    "deleted_at" timestamp with time zone,
    "blog_id" "text",
    CONSTRAINT "widget_blocks_content_type_check" CHECK (("content_type" = ANY (ARRAY['article'::"text", 'page'::"text", 'product'::"text"]))),
    CONSTRAINT "widget_blocks_display_type_check" CHECK (("display_type" = ANY (ARRAY['grid'::"text", 'slider'::"text"]))),
    CONSTRAINT "widget_blocks_grid_desktop_cols_check" CHECK (("grid_desktop_cols" = ANY (ARRAY[3, 4, 5]))),
    CONSTRAINT "widget_blocks_grid_mobile_cols_check" CHECK (("grid_mobile_cols" = ANY (ARRAY[1, 2])))
);


ALTER TABLE "public"."widget_blocks" OWNER TO "postgres";


COMMENT ON COLUMN "public"."widget_blocks"."grid_gap_px" IS 'Gap between product cards in px (8–48), grid + slider';



COMMENT ON COLUMN "public"."widget_blocks"."blog_id" IS 'Haravan blog id — bắt buộc cho content_type=article (cleanup uninstall, API article).';



CREATE TABLE IF NOT EXISTS "public"."widget_config_v2" (
    "org_id" "text" NOT NULL,
    "config" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "deleted_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."widget_config_v2" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."widget_events" (
    "event_id" "text" NOT NULL,
    "org_id" "text" NOT NULL,
    "type" "text" NOT NULL,
    "content_type" "text" NOT NULL,
    "content_id" "text" NOT NULL,
    "block_index" integer NOT NULL,
    "product_id" "text" NOT NULL,
    "variant_id" "text",
    "quantity" integer,
    "visitor_id" "text" NOT NULL,
    "render_mode" "text" NOT NULL,
    "theme_family" "text",
    "source" "text" NOT NULL,
    "method" "text" NOT NULL,
    "occurred_at" timestamp with time zone NOT NULL,
    "received_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "widget_events_block_index_check" CHECK (("block_index" >= 0)),
    CONSTRAINT "widget_events_content_type_check" CHECK (("content_type" = ANY (ARRAY['article'::"text", 'page'::"text", 'product'::"text"]))),
    CONSTRAINT "widget_events_method_check" CHECK (("method" = ANY (ARRAY['direct'::"text", 'cart_diff'::"text", 'form_submit'::"text"]))),
    CONSTRAINT "widget_events_quantity_check" CHECK ((("quantity" IS NULL) OR ("quantity" > 0))),
    CONSTRAINT "widget_events_render_mode_check" CHECK (("render_mode" = ANY (ARRAY['iframe'::"text", 'theme'::"text"]))),
    CONSTRAINT "widget_events_source_check" CHECK (("source" = ANY (ARRAY['block'::"text", 'quickview'::"text"]))),
    CONSTRAINT "widget_events_type_check" CHECK (("type" = ANY (ARRAY['product_click'::"text", 'atc_direct'::"text", 'atc_assisted'::"text"])))
);


ALTER TABLE "public"."widget_events" OWNER TO "postgres";


ALTER TABLE ONLY "public"."haravan_oauth_states"
    ADD CONSTRAINT "haravan_oauth_states_pkey" PRIMARY KEY ("state");



ALTER TABLE ONLY "public"."haravan_sessions"
    ADD CONSTRAINT "haravan_sessions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."shop_subscriptions"
    ADD CONSTRAINT "shop_subscriptions_pkey" PRIMARY KEY ("org_id");



ALTER TABLE ONLY "public"."shop_trials"
    ADD CONSTRAINT "shop_trials_pkey" PRIMARY KEY ("org_id");



ALTER TABLE ONLY "public"."widget_block_history"
    ADD CONSTRAINT "widget_block_history_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."widget_blocks"
    ADD CONSTRAINT "widget_blocks_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."widget_config_v2"
    ADD CONSTRAINT "widget_config_v2_pkey" PRIMARY KEY ("org_id");



ALTER TABLE ONLY "public"."widget_events"
    ADD CONSTRAINT "widget_events_pkey" PRIMARY KEY ("event_id");



CREATE UNIQUE INDEX "haravan_oauth_states_nonce_key" ON "public"."haravan_oauth_states" USING "btree" ("nonce");



CREATE UNIQUE INDEX "haravan_sessions_user_sub_key" ON "public"."haravan_sessions" USING "btree" ("user_sub");



CREATE INDEX "idx_haravan_oauth_states_expires" ON "public"."haravan_oauth_states" USING "btree" ("expires_at");



CREATE INDEX "idx_haravan_sessions_expires" ON "public"."haravan_sessions" USING "btree" ("token_expires_at");



CREATE INDEX "idx_haravan_sessions_orgid" ON "public"."haravan_sessions" USING "btree" ("orgid") WHERE ("orgid" IS NOT NULL);



CREATE INDEX "idx_widget_blocks_org_content" ON "public"."widget_blocks" USING "btree" ("org_id", "content_type", "content_id");



CREATE INDEX "widget_block_history_org_actor_sub_idx" ON "public"."widget_block_history" USING "btree" ("org_id", "actor_sub");



CREATE INDEX "widget_block_history_org_created_id_idx" ON "public"."widget_block_history" USING "btree" ("org_id", "created_at" DESC, "id" DESC);



CREATE INDEX "widget_block_history_org_created_idx" ON "public"."widget_block_history" USING "btree" ("org_id", "created_at" DESC);



CREATE INDEX "widget_events_org_content_idx" ON "public"."widget_events" USING "btree" ("org_id", "content_type", "content_id");



CREATE INDEX "widget_events_org_occurred_idx" ON "public"."widget_events" USING "btree" ("org_id", "occurred_at");



CREATE INDEX "widget_events_org_product_idx" ON "public"."widget_events" USING "btree" ("org_id", "product_id");



ALTER TABLE "public"."haravan_oauth_states" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."haravan_sessions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."shop_subscriptions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."shop_trials" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."widget_block_history" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."widget_blocks" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."widget_config_v2" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."widget_events" ENABLE ROW LEVEL SECURITY;


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



REVOKE ALL ON FUNCTION "public"."plan_block_usage"("p_org_id" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."plan_block_usage"("p_org_id" "text") TO "service_role";



GRANT ALL ON TABLE "public"."haravan_oauth_states" TO "anon";
GRANT ALL ON TABLE "public"."haravan_oauth_states" TO "authenticated";
GRANT ALL ON TABLE "public"."haravan_oauth_states" TO "service_role";



GRANT ALL ON TABLE "public"."haravan_sessions" TO "anon";
GRANT ALL ON TABLE "public"."haravan_sessions" TO "authenticated";
GRANT ALL ON TABLE "public"."haravan_sessions" TO "service_role";



GRANT ALL ON TABLE "public"."shop_subscriptions" TO "anon";
GRANT ALL ON TABLE "public"."shop_subscriptions" TO "authenticated";
GRANT ALL ON TABLE "public"."shop_subscriptions" TO "service_role";



GRANT ALL ON TABLE "public"."shop_trials" TO "service_role";



GRANT ALL ON TABLE "public"."widget_block_history" TO "anon";
GRANT ALL ON TABLE "public"."widget_block_history" TO "authenticated";
GRANT ALL ON TABLE "public"."widget_block_history" TO "service_role";



GRANT ALL ON TABLE "public"."widget_blocks" TO "anon";
GRANT ALL ON TABLE "public"."widget_blocks" TO "authenticated";
GRANT ALL ON TABLE "public"."widget_blocks" TO "service_role";



GRANT ALL ON TABLE "public"."widget_config_v2" TO "anon";
GRANT ALL ON TABLE "public"."widget_config_v2" TO "authenticated";
GRANT ALL ON TABLE "public"."widget_config_v2" TO "service_role";



GRANT ALL ON TABLE "public"."widget_events" TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";
