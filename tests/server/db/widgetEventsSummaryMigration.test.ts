import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const MIGRATION = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/20261205000000_widget_events_summary.sql'),
  'utf8',
).replace(/\s+/g, ' ');
const SUMMARY_SIGNATURE =
  'public.widget_events_summary(text, timestamptz, timestamptz, text, text, integer)';

describe('migration widget_events_summary', () => {
  it('tạo hàm tổng hợp, chạy với quyền người gọi, khoá search_path', () => {
    expect(MIGRATION).toContain(`CREATE OR REPLACE FUNCTION ${SUMMARY_SIGNATURE.split('(')[0]}(`);
    expect(MIGRATION).not.toMatch(/SECURITY DEFINER/i);
    expect(MIGRATION).toContain('SET search_path = public, pg_temp');
  });

  it('thu quyền gọi hàm tổng hợp của public, anon, authenticated và chỉ cấp cho service_role', () => {
    expect(MIGRATION).toContain(`REVOKE EXECUTE ON FUNCTION ${SUMMARY_SIGNATURE} FROM PUBLIC, anon, authenticated;`);
    expect(MIGRATION).toContain(`GRANT EXECUTE ON FUNCTION ${SUMMARY_SIGNATURE} TO service_role;`);
  });

  it('sửa quyền plan_block_usage trong cùng migration', () => {
    expect(MIGRATION).toContain('REVOKE EXECUTE ON FUNCTION public.plan_block_usage(text) FROM PUBLIC, anon, authenticated;');
    expect(MIGRATION).toContain('GRANT EXECUTE ON FUNCTION public.plan_block_usage(text) TO service_role;');
  });

  it('thu quyền sau khi tạo hàm (hàm mới được cấp mặc định cho anon, authenticated)', () => {
    expect(MIGRATION.indexOf('CREATE OR REPLACE FUNCTION')).toBeLessThan(MIGRATION.indexOf('REVOKE EXECUTE'));
  });

  it('luôn lọc theo org_id và chỉ đọc bảng widget_events', () => {
    expect(MIGRATION).toContain('FROM public.widget_events WHERE org_id = p_org_id');
    expect(MIGRATION).not.toMatch(/\b(INSERT|UPDATE|DELETE|DROP)\b/i);
  });

  it('nhóm ngày theo múi giờ truyền vào và xếp hạng theo số thêm giỏ rồi lượt bấm', () => {
    expect(MIGRATION).toContain('AT TIME ZONE p_time_zone');
    expect(MIGRATION).toContain('ORDER BY atc DESC, clicks DESC');
  });
});
