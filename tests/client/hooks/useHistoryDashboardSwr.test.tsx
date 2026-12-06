// @vitest-environment happy-dom
import { act, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';

const { listHistory, getDashboard } = vi.hoisted(() => ({ listHistory: vi.fn(), getDashboard: vi.fn() }));
vi.mock('@/client/services/historyService', () => ({ listHistory }));
vi.mock('@/client/services/dashboardService', () => ({ getDashboard }));

import { DashboardPhase, useDashboard } from '@/client/hooks/useDashboard';
import { HISTORY_KEY_PREFIX, historyKey, HistoryPhase, useHistory } from '@/client/hooks/useHistory';
import { invalidateSWR } from '@/client/hooks/useSWRResource';
import type { HistoryFilter } from '@/client/app/historyQuery';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

const item = (id: string) => ({ id, content_title: id });
const filterOf = (overrides: Partial<HistoryFilter> = {}): HistoryFilter => ({ type: undefined, user: undefined, range: '7d', ...overrides });

const seenHistory: string[] = [];
let loadMore: (() => void) | null = null;
function HistoryProbe({ filter }: { filter: HistoryFilter }) {
  const h = useHistory(filter);
  const text = h.state.phase === HistoryPhase.Ready ? `ready:${h.state.items.map((i) => i.id).join(',')}:${h.state.nextCursor ?? '-'}` : h.state.phase;
  loadMore = h.loadMore;
  useEffect(() => {
    seenHistory.push(text);
  });
  return <div>{text}</div>;
}

const seenDash: string[] = [];
function DashProbe() {
  const { state } = useDashboard();
  const text = state.phase === DashboardPhase.Ready ? `ready:${state.data.stats.block_count}` : state.phase;
  useEffect(() => {
    seenDash.push(text);
  });
  return <div>{text}</div>;
}

describe('historyKey', () => {
  it('có tiền tố và khác nhau theo bộ lọc', () => {
    expect(historyKey(filterOf()).startsWith(HISTORY_KEY_PREFIX)).toBe(true);
    expect(historyKey(filterOf())).not.toBe(historyKey(filterOf({ type: 'page' })));
    expect(historyKey(filterOf())).not.toBe(historyKey(filterOf({ range: '30d' })));
    expect(historyKey(filterOf())).not.toBe(historyKey(filterOf({ user: 'unknown' })));
  });
});

describe('useHistory với SWR', () => {
  it('đổi bộ lọc rồi quay lại: hiện ngay dữ liệu cũ, không nháy khung chờ; tải thêm nối trang', async () => {
    listHistory.mockImplementation(async ({ filter, cursor }: { filter: HistoryFilter; cursor?: string }) => {
      if (cursor) return { ok: true, data: { items: [item('3'), item('2')], next_cursor: null }, error: null, requestId: null };
      const id = filter.type ?? 'all';
      return { ok: true, data: { items: [item(`${id}-1`), item('2')], next_cursor: 'c1', actors: [] }, error: null, requestId: null };
    });
    const el = document.createElement('div');
    document.body.appendChild(el);
    const root = createRoot(el);
    await act(async () => root.render(<HistoryProbe filter={filterOf()} />));
    await flush();
    expect(el.textContent).toBe('ready:all-1,2:c1');

    await act(async () => loadMore?.());
    await flush();
    expect(el.textContent).toBe('ready:all-1,2,3:-');

    await act(async () => root.render(<HistoryProbe filter={filterOf({ type: 'page' })} />));
    await flush();
    expect(el.textContent).toBe('ready:page-1,2:c1');

    invalidateSWR(HISTORY_KEY_PREFIX);
    seenHistory.length = 0;
    await act(async () => root.render(<HistoryProbe filter={filterOf()} />));
    await flush();
    expect(seenHistory[0]).toBe('ready:all-1,2:c1');
    expect(seenHistory).not.toContain('loading');
    await act(async () => root.unmount());
  });

  it('lỗi tải trang đầu hiện Error', async () => {
    listHistory.mockResolvedValue({ ok: false, data: null, error: 'http', requestId: 'req-1' });
    const el = document.createElement('div');
    document.body.appendChild(el);
    const root = createRoot(el);
    await act(async () => root.render(<HistoryProbe filter={filterOf({ type: 'product', user: 'unknown' })} />));
    await flush();
    expect(el.textContent).toBe('error');
    await act(async () => root.unmount());
  });
});

describe('useDashboard với SWR', () => {
  it('mở lại màn thì hiện ngay số liệu cũ rồi cập nhật ngầm', async () => {
    let n = 0;
    getDashboard.mockImplementation(async () => ({
      ok: true,
      data: { stats: { block_count: ++n }, attention: [], recent: [], truncated: false },
      error: null,
      requestId: null,
    }));
    const el = document.createElement('div');
    document.body.appendChild(el);
    const root = createRoot(el);
    await act(async () => root.render(<DashProbe />));
    await flush();
    expect(el.textContent).toBe('ready:1');
    await act(async () => root.unmount());

    invalidateSWR('dashboard');
    seenDash.length = 0;
    const root2 = createRoot(el);
    await act(async () => root2.render(<DashProbe />));
    await flush();
    expect(seenDash[0]).toBe('ready:1');
    expect(seenDash).not.toContain('loading');
    expect(el.textContent).toBe('ready:2');
    await act(async () => root2.unmount());
  });
});
