import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FeedbackStatus } from '@/shared/constants/opsHub';

const sql = readFileSync(resolve(__dirname, '../../../supabase/migrations/20261208020000_ops_hub.sql'), 'utf8');

describe('migration ops_hub', () => {
  it('mọi bảng mới bật RLS và chỉ service_role được đọc ghi', () => {
    for (const table of ['shop_installs', 'ops_outbox', 'ops_commands', 'feedback']) {
      expect(sql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`);
      expect(sql).toContain(`REVOKE ALL ON TABLE public.${table} FROM PUBLIC, anon, authenticated`);
      expect(sql).toContain(`GRANT ALL ON TABLE public.${table} TO service_role`);
    }
  });

  it('danh bạ shop có đủ trường của đặc tả Ops Hub', () => {
    for (const column of ['shop_name', 'shop_domain', 'owner_email', 'installed_at', 'uninstalled_at', 'reinstall_count', 'last_active_at', 'locked_at', 'lock_reason', 'trial_ends_override', 'comped']) {
      expect(sql).toMatch(new RegExp(`\\b${column}\\b`));
    }
  });

  it('điền sẵn danh bạ từ session hiện có và từ shop đã từng dùng thử, không ghi đè', () => {
    expect(sql).toMatch(/INSERT INTO public\.shop_installs[\s\S]*FROM public\.haravan_sessions[\s\S]*ON CONFLICT \(org_id\) DO NOTHING/);
    expect(sql).toMatch(/INSERT INTO public\.shop_installs[\s\S]*FROM public\.shop_trials[\s\S]*ON CONFLICT \(org_id\) DO NOTHING/);
  });

  it('outbox chống trùng theo event_id; trạng thái góp ý khớp hằng số app', () => {
    expect(sql).toContain('event_id uuid NOT NULL UNIQUE');
    for (const status of Object.values(FeedbackStatus)) expect(sql).toContain(`'${status}'`);
  });
});
