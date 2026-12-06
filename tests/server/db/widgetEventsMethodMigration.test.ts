import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TrackMethod } from '@/shared/constants/tracking';

const MIGRATIONS_DIR = resolve(process.cwd(), 'supabase/migrations');
const MIGRATION_FILE = '20261205120000_widget_events_method_cart_event.sql';
const sql = readFileSync(resolve(MIGRATIONS_DIR, MIGRATION_FILE), 'utf8').replace(/\s+/g, ' ');
const baseline = readFileSync(resolve(MIGRATIONS_DIR, '20261204000000_baseline.sql'), 'utf8');

function allowedMethods(source: string): string[] {
  const match = /method = ANY \(ARRAY\[(.*?)\]/.exec(source);
  return [...(match?.[1] ?? '').matchAll(/'([a-z_]+)'::text/g)].map((item) => item[1] ?? '');
}

describe('migration widget_events_method_check', () => {
  it('chạy sau baseline và sau migration tổng hợp', () => {
    const files = readdirSync(MIGRATIONS_DIR).filter((name) => name.endsWith('.sql')).sort();
    expect(files.indexOf(MIGRATION_FILE)).toBeGreaterThan(files.indexOf('20261204000000_baseline.sql'));
    expect(files.indexOf(MIGRATION_FILE)).toBeGreaterThan(files.indexOf('20261205000000_widget_events_summary.sql'));
  });

  it('thay đúng ràng buộc widget_events_method_check của baseline', () => {
    expect(baseline).toContain('"widget_events_method_check"');
    expect(sql).toContain('ALTER TABLE public.widget_events DROP CONSTRAINT IF EXISTS widget_events_method_check;');
    expect(sql).toContain('ADD CONSTRAINT widget_events_method_check');
  });

  it('cho phép thêm cart_event, giữ ba giá trị cũ, không cho giá trị nào khác', () => {
    expect(allowedMethods(sql)).toEqual(['direct', 'cart_diff', 'form_submit', 'cart_event']);
    expect(allowedMethods(sql).sort()).toEqual(Object.values(TrackMethod).sort());
    expect(allowedMethods(baseline.replace(/"/g, '').replace(/\s+/g, ' '))).toEqual(['direct', 'cart_diff', 'form_submit']);
  });
});
