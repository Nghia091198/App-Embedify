import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '../../..');
const MIGRATIONS_DIR = path.join(ROOT, 'supabase/migrations');
const baseline = readFileSync(path.join(MIGRATIONS_DIR, '20261204000000_baseline.sql'), 'utf8');

function statementContaining(sql: string, fragment: string): string {
  const start = sql.indexOf(fragment);
  expect(start).toBeGreaterThan(-1);
  return sql.slice(start, sql.indexOf(';', start));
}

describe('SQL cho gói dịch vụ (baseline)', () => {
  it('shop_trials: bật RLS, chỉ service_role truy cập', () => {
    const table = statementContaining(baseline, 'CREATE TABLE IF NOT EXISTS "public"."shop_trials"');
    expect(table).toContain('"org_id" "text" NOT NULL');
    expect(table).toContain('"trial_started_at" timestamp with time zone DEFAULT "now"() NOT NULL');
    expect(baseline).toContain('ALTER TABLE ONLY "public"."shop_trials"\n    ADD CONSTRAINT "shop_trials_pkey" PRIMARY KEY ("org_id")');
    expect(baseline).toContain('ALTER TABLE "public"."shop_trials" ENABLE ROW LEVEL SECURITY');
    expect(baseline).not.toContain('"public"."shop_trials" DISABLE ROW LEVEL SECURITY');
    expect(baseline).toContain('GRANT ALL ON TABLE "public"."shop_trials" TO "service_role"');
  });

  it('plan_block_usage: đếm nội dung không trùng ngay trong SQL, bỏ block đã xoá mềm', () => {
    const start = baseline.indexOf('CREATE OR REPLACE FUNCTION "public"."plan_block_usage"');
    expect(start).toBeGreaterThan(-1);
    const body = baseline.slice(start, baseline.indexOf('$$;', baseline.indexOf('$$', start) + 2));
    expect(body).toContain('group by content_type, content_id');
    expect(body).toContain('deleted_at is null');
    expect(body).toContain('org_id = p_org_id');
    expect(body).not.toMatch(/\blimit\b/i);
    expect(baseline).toContain('GRANT ALL ON FUNCTION "public"."plan_block_usage"("p_org_id" "text") TO "service_role"');
  });

  it('không có chú thích trong file migration', () => {
    const files = readdirSync(MIGRATIONS_DIR).filter((name) => name.endsWith('.sql'));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      expect(readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8')).not.toMatch(/(^|\n)\s*--|\/\*/);
    }
  });
});