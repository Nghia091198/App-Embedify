import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SUPPORT_MESSAGE_MAX_LENGTH } from '@/shared/constants/support';

const sql = readFileSync(resolve(__dirname, '../../../supabase/migrations/20261208000000_support_messages.sql'), 'utf8');

describe('migration support_messages', () => {
  it('bật RLS và chỉ service_role được đọc ghi', () => {
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY');
    expect(sql).toContain('REVOKE ALL ON TABLE public.support_messages FROM PUBLIC, anon, authenticated');
    expect(sql).toContain('TO service_role');
  });

  it('giới hạn độ dài khớp hằng số app và chỉ 2 loại người gửi', () => {
    expect(sql).toContain(`char_length(body) BETWEEN 1 AND ${SUPPORT_MESSAGE_MAX_LENGTH}`);
    expect(sql).toContain("sender IN ('merchant', 'support')");
  });

  it('id tin Telegram là duy nhất để tìm shop khi trả lời và chống lưu trùng', () => {
    expect(sql).toMatch(/UNIQUE INDEX[\s\S]*telegram_message_id/);
  });
});

describe('thứ tự migration', () => {
  it('support_messages chạy sau migration dữ liệu cũ', async () => {
    const { readdirSync } = await import('node:fs');
    const files = readdirSync(resolve(__dirname, '../../../supabase/migrations')).filter((name) => name.endsWith('.sql')).sort();
    expect(files.indexOf('20261208000000_support_messages.sql')).toBeLessThan(files.indexOf('20261208010000_support_threads.sql'));
    expect(files.indexOf('20261208010000_support_threads.sql')).toBeGreaterThan(-1);
  });
});

describe('migration support_threads', () => {
  const threads = readFileSync(resolve(__dirname, '../../../supabase/migrations/20261208010000_support_threads.sql'), 'utf8');

  it('mỗi shop một chủ đề, mỗi chủ đề thuộc một shop; chỉ service_role đọc ghi', () => {
    expect(threads).toContain('org_id text PRIMARY KEY');
    expect(threads).toMatch(/UNIQUE INDEX[\s\S]*telegram_topic_id/);
    expect(threads).toContain('ENABLE ROW LEVEL SECURITY');
    expect(threads).toContain('REVOKE ALL ON TABLE public.support_threads FROM PUBLIC, anon, authenticated');
  });
});
