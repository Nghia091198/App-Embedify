import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = resolve(process.cwd(), 'supabase/migrations');
const FILE = '20261206000000_widget_data_retention.sql';
const sql = readFileSync(resolve(DIR, FILE), 'utf8').replace(/\s+/g, ' ');
const SIGNATURE = 'public.purge_expired_widget_data(timestamptz, integer)';

describe('migration widget_data_retention', () => {
  it('chạy sau các migration trước', () => {
    const files = readdirSync(DIR).filter((name) => name.endsWith('.sql')).sort();
    const position = files.indexOf(FILE);
    expect(position).toBeGreaterThan(files.indexOf('20261205120000_widget_events_method_cart_event.sql'));
    expect(files.indexOf('20261205000000_widget_events_summary.sql')).toBeLessThan(position);
  });

  it('chỉ xoá hai bảng widget_events và widget_block_history, theo mốc thời gian truyền vào', () => {
    const deleted = [...sql.matchAll(/DELETE FROM (public\.\w+)/g)].map((match) => match[1]);
    expect(deleted).toEqual(['public.widget_events', 'public.widget_block_history']);
    expect(sql).toContain('WHERE occurred_at < p_cutoff');
    expect(sql).toContain('WHERE created_at < p_cutoff');
    expect(sql).not.toMatch(/\b(TRUNCATE|DROP TABLE|DROP FUNCTION)\b/i);
  });

  it('xoá theo lô có giới hạn, từ cũ tới mới', () => {
    expect(sql.match(/LIMIT p_batch/g)).toHaveLength(2);
    expect(sql).toContain('ORDER BY occurred_at');
    expect(sql).toContain('ORDER BY created_at');
  });

  it('từ chối tham số sai (mốc rỗng hoặc lô nhỏ hơn 1)', () => {
    expect(sql).toContain('IF p_cutoff IS NULL OR p_batch IS NULL OR p_batch < 1 THEN RAISE EXCEPTION');
  });

  it('chỉ service_role được gọi; khoá search_path; không dùng SECURITY DEFINER', () => {
    expect(sql).toContain(`REVOKE EXECUTE ON FUNCTION ${SIGNATURE} FROM PUBLIC, anon, authenticated;`);
    expect(sql).toContain(`GRANT EXECUTE ON FUNCTION ${SIGNATURE} TO service_role;`);
    expect(sql).toContain('SET search_path = public, pg_temp');
    expect(sql).not.toMatch(/SECURITY DEFINER/i);
    expect(sql.indexOf('CREATE OR REPLACE FUNCTION')).toBeLessThan(sql.indexOf('REVOKE EXECUTE'));
  });

  it('có chỉ mục theo thời gian để xoá nhanh, không khoá bảng', () => {
    expect(sql).toContain('CREATE INDEX IF NOT EXISTS widget_events_occurred_idx ON public.widget_events (occurred_at)');
    expect(sql).toContain('CREATE INDEX IF NOT EXISTS widget_block_history_created_idx ON public.widget_block_history (created_at)');
  });
});
