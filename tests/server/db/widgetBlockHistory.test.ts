import { beforeEach, describe, expect, it, vi } from 'vitest';

interface Result {
  data?: unknown;
  error?: { code?: string; message?: string } | null;
}

const state = vi.hoisted(() => ({
  results: [] as unknown[],
  calls: [] as { method: string; args: unknown[] }[],
}));

function makeBuilder() {
  const builder: Record<string, unknown> = {};
  const record = (method: string) =>
    (...args: unknown[]) => {
      state.calls.push({ method, args });
      return builder;
    };
  for (const method of ['select', 'eq', 'is', 'gte', 'or', 'order', 'limit', 'insert']) builder[method] = record(method);
  builder.then = (resolve: (value: unknown) => unknown) => resolve(state.results.shift() ?? { data: [], error: null });
  return builder;
}

vi.mock('@/server/db/client.js', () => ({ getSupabaseAdmin: () => ({ from: () => makeBuilder() }) }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import type { BlockHistoryEvent } from '@/shared/lib/blockHistoryDiff';
import { insertBlockHistoryEvents, listHistoryActors, listHistoryPage, parseSettingChanges } from '@/server/db/widgetBlockHistory';

const missing = (column: string): Result => ({ error: { code: 'PGRST204', message: `Could not find the '${column}' column` } });
const ok: Result = { error: null };

const EVENT: BlockHistoryEvent = { action: 'updated', block_index: 0, block_label: 'B', product_changes: [], setting_changes: [] };
const ARGS: Parameters<typeof insertBlockHistoryEvents>[1] = {
  content_type: 'article',
  content_id: '5',
  content_blog_id: '9',
  content_title: 'T',
  actor_sub: 's1',
  actor_name: 'An',
  actor_email: 'a@x.co',
  events: [EVENT],
};

function insertedRows(): Record<string, unknown>[][] {
  return state.calls.filter((c) => c.method === 'insert').map((c) => c.args[0] as Record<string, unknown>[]);
}

describe('insertBlockHistoryEvents', () => {
  beforeEach(() => {
    state.results = [];
    state.calls = [];
  });

  it('ghi đủ cột mới và detail gộp product + setting', async () => {
    state.results = [ok];
    await insertBlockHistoryEvents('org1', {
      ...ARGS,
      events: [
        {
          ...EVENT,
          product_changes: [{ type: 'product_added', product_id: '1', product_title: 'A' }],
          setting_changes: [{ type: 'setting_changed', field: 'title', from: null, to: 'X' }],
        },
      ],
    });
    const row = insertedRows()[0]?.[0];
    expect(row).toMatchObject({ org_id: 'org1', actor_sub: 's1', content_blog_id: '9', actor_email: 'a@x.co' });
    expect(row).not.toHaveProperty('content_thumbnail');
    expect(row?.detail).toHaveLength(2);
  });

  it('không có sự kiện thì không ghi', async () => {
    await insertBlockHistoryEvents('org1', { ...ARGS, events: [] });
    expect(state.calls).toHaveLength(0);
  });

  it('DB chưa có actor_sub / content_blog_id thì bỏ hai cột đó và vẫn ghi', async () => {
    state.results = [missing('actor_sub'), missing('content_blog_id'), ok];
    await insertBlockHistoryEvents('org1', ARGS);
    const attempts = insertedRows();
    expect(attempts).toHaveLength(3);
    expect(attempts[2]?.[0]).not.toHaveProperty('actor_sub');
    expect(attempts[2]?.[0]).not.toHaveProperty('content_blog_id');
    expect(attempts[2]?.[0]).toMatchObject({ actor_name: 'An', actor_email: 'a@x.co' });
  });

  it('DB thiếu cả cột cũ actor_name / detail thì bỏ dần', async () => {
    state.results = [missing('actor_sub'), missing('content_blog_id'), missing('actor_name'), missing('actor_email'), missing('detail'), ok];
    await insertBlockHistoryEvents('org1', ARGS);
    const last = insertedRows().at(-1)?.[0];
    expect(last).not.toHaveProperty('detail');
    expect(last).not.toHaveProperty('actor_name');
    expect(last).toMatchObject({ org_id: 'org1', action: 'updated' });
  });

  it('lỗi khác thì ném', async () => {
    state.results = [{ error: { code: '23505', message: 'dup' } }];
    await expect(insertBlockHistoryEvents('org1', ARGS)).rejects.toThrow('widget_block_history insert failed');
  });
});

describe('listHistoryPage', () => {
  beforeEach(() => {
    state.results = [];
    state.calls = [];
  });

  const row = (id: string) => ({
    id,
    content_type: 'page',
    content_id: '1',
    content_title: 'T',
    action: 'updated',
    block_index: 0,
    block_label: 'B',
    actor_name: null,
    actor_email: null,
    actor_sub: null,
    content_blog_id: null,
    detail: [
      { type: 'product_added', product_id: '1', product_title: 'A' },
      { type: 'setting_changed', field: 'title', from: 'a', to: 'b' },
      { type: 'setting_changed', field: 'lạ', from: 1, to: 2 },
      { type: 'kiểu_lạ' },
    ],
    created_at: '2026-01-01T00:00:00.000Z',
  });

  it('lấy limit+1 để biết còn trang, cắt về limit, tách detail theo type', async () => {
    state.results = [{ data: [row('3'), row('2'), row('1')], error: null }];
    const page = await listHistoryPage('org1', { limit: 2 });
    expect(page.hasMore).toBe(true);
    expect(page.records.map((r) => r.id)).toEqual(['3', '2']);
    expect(page.records[0]?.product_changes).toHaveLength(1);
    expect(page.records[0]?.setting_changes).toEqual([{ type: 'setting_changed', field: 'title', from: 'a', to: 'b' }]);
    expect(state.calls.find((c) => c.method === 'limit')?.args[0]).toBe(3);
    expect(state.calls.find((c) => c.method === 'eq')?.args).toEqual(['org_id', 'org1']);
  });

  it('áp cursor bằng created_at và id', async () => {
    state.results = [{ data: [], error: null }];
    await listHistoryPage('org1', { limit: 5, cursor: { createdAt: '2026-01-01T00:00:00.000Z', id: '7' } });
    expect(state.calls.find((c) => c.method === 'or')?.args[0]).toBe(
      'created_at.lt.2026-01-01T00:00:00.000Z,and(created_at.eq.2026-01-01T00:00:00.000Z,id.lt.7)',
    );
  });

  it('lọc email chỉ lấy dòng chưa có actor_sub', async () => {
    state.results = [{ data: [], error: null }];
    await listHistoryPage('org1', { limit: 5, user: { kind: 'email', email: 'a@x.co' } });
    expect(state.calls.filter((c) => c.method === 'is').map((c) => c.args)).toEqual([['actor_sub', null]]);
  });

  it('DB chưa có actor_sub: thử lại không dùng cột đó, lọc email bỏ điều kiện is null', async () => {
    state.results = [missing('actor_sub'), { data: [{ ...row('1'), actor_sub: undefined }], error: null }];
    const page = await listHistoryPage('org1', { limit: 5, user: { kind: 'email', email: 'a@x.co' } });
    expect(page.records).toHaveLength(1);
    const selects = state.calls.filter((c) => c.method === 'select').map((c) => String(c.args[0]));
    expect(selects[0]).toContain('actor_sub');
    expect(selects[1]).not.toContain('actor_sub');
    const secondSelect = state.calls.map((c) => c.method).lastIndexOf('select');
    expect(state.calls.slice(secondSelect).filter((c) => c.method === 'is')).toHaveLength(0);
  });

  it('DB chưa có actor_sub: lọc theo sub trả rỗng', async () => {
    state.results = [missing('actor_sub')];
    expect(await listHistoryPage('org1', { limit: 5, user: { kind: 'sub', sub: 's' } })).toEqual({ records: [], hasMore: false });
  });

  it('lỗi khác thì ném', async () => {
    state.results = [{ error: { code: 'XX', message: 'boom' } }];
    await expect(listHistoryPage('org1', { limit: 5 })).rejects.toMatchObject({ message: 'boom' });
  });
});

describe('listHistoryActors', () => {
  beforeEach(() => {
    state.results = [];
    state.calls = [];
  });

  it('lùi về truy vấn không có actor_sub khi thiếu cột', async () => {
    state.results = [missing('actor_sub'), { data: [{ actor_name: 'An', actor_email: 'a@x.co' }], error: null }];
    const actors = await listHistoryActors('org1', 1000);
    expect(actors).toEqual([{ actor_sub: null, actor_name: 'An', actor_email: 'a@x.co' }]);
    expect(state.calls.filter((c) => c.method === 'limit').map((c) => c.args[0])).toEqual([1000, 1000]);
  });
});

describe('parseSettingChanges', () => {
  it('không phải mảng thì rỗng', () => {
    expect(parseSettingChanges(null)).toEqual([]);
    expect(parseSettingChanges({})).toEqual([]);
  });

  it('giá trị sai kiểu thành null', () => {
    expect(parseSettingChanges([{ type: 'setting_changed', field: 'position', from: {}, to: 'end' }])).toEqual([
      { type: 'setting_changed', field: 'position', from: null, to: 'end' },
    ]);
  });
});
