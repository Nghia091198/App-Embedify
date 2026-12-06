import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  rows: new Map<string, string>(),
  upserts: [] as Array<{ row: unknown; options: unknown }>,
  selectError: null as Error | null,
  upsertError: null as Error | null,
  selects: 0,
}));

vi.mock('@/server/db/client.js', () => ({
  getSupabaseAdmin: () => ({
    from: (table: string) => {
      if (table !== 'shop_trials') throw new Error(`unexpected table ${table}`);
      return {
        select: () => ({
          eq: (_column: string, orgId: string) => ({
            maybeSingle: async () => {
              state.selects += 1;
              if (state.selectError) return { data: null, error: state.selectError };
              const startedAt = state.rows.get(orgId);
              return { data: startedAt ? { trial_started_at: startedAt } : null, error: null };
            },
          }),
        }),
        upsert: async (row: { org_id: string }, options: unknown) => {
          state.upserts.push({ row, options });
          if (state.upsertError) return { error: state.upsertError };
          if (!state.rows.has(row.org_id)) state.rows.set(row.org_id, '2026-12-01T00:00:00.000Z');
          return { error: null };
        },
      };
    },
  }),
}));

import { getOrCreateTrialStart } from '@/server/db/shopTrials';

describe('getOrCreateTrialStart', () => {
  beforeEach(() => {
    state.rows.clear();
    state.upserts.length = 0;
    state.selectError = null;
    state.upsertError = null;
    state.selects = 0;
  });

  it('đã có dòng: trả ngày đã lưu, không ghi', async () => {
    state.rows.set('1', '2026-11-20T00:00:00.000Z');
    expect((await getOrCreateTrialStart('1')).toISOString()).toBe('2026-11-20T00:00:00.000Z');
    expect(state.upserts).toHaveLength(0);
    expect(state.selects).toBe(1);
  });

  it('chưa có dòng: tạo bằng upsert bỏ qua trùng rồi đọc lại', async () => {
    const date = await getOrCreateTrialStart('2');
    expect(date.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(state.upserts).toEqual([{ row: { org_id: '2' }, options: { onConflict: 'org_id', ignoreDuplicates: true } }]);
  });

  it('gọi lại sau khi đã tạo: giữ nguyên ngày, không ghi lần nữa', async () => {
    const first = await getOrCreateTrialStart('3');
    const second = await getOrCreateTrialStart('3');
    expect(second.toISOString()).toBe(first.toISOString());
    expect(state.upserts).toHaveLength(1);
  });

  it('lỗi đọc hoặc ghi được ném ra', async () => {
    state.selectError = new Error('read failed');
    await expect(getOrCreateTrialStart('4')).rejects.toThrow('read failed');
    state.selectError = null;
    state.upsertError = new Error('write failed');
    await expect(getOrCreateTrialStart('5')).rejects.toThrow('write failed');
  });
});
