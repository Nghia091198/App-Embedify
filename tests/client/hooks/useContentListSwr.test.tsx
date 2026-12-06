// @vitest-environment happy-dom
import { act, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';

const { listContentsByType } = vi.hoisted(() => ({ listContentsByType: vi.fn() }));
vi.mock('@/client/services/contentsService', () => ({ listContentsByType }));

import { ContentListPhase, useContentList } from '@/client/hooks/useContentList';
import { invalidateSWR } from '@/client/hooks/useSWRResource';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const base = { q: '', status: undefined, page: 1, pageSize: 20 };

const seen: string[] = [];
function Probe({ type }: { type: 'article' | 'page' }) {
  const { state } = useContentList({ type, query: base });
  const text = state.phase === ContentListPhase.Ready ? `ready:${state.data.items[0]?.title}` : state.phase;
  useEffect(() => {
    seen.push(text);
  });
  return <div>{text}</div>;
}

describe('useContentList với SWR', () => {
  it('quay lại tab đã xem thì hiện ngay dữ liệu cũ, rồi cập nhật ngầm', async () => {
    let n = 0;
    listContentsByType.mockImplementation(async ({ type }: { type: string }) => ({
      ok: true,
      data: { items: [{ id: '1', title: `${type}-${++n}` }] },
    }));
    const el = document.createElement('div');
    document.body.appendChild(el);
    const root = createRoot(el);
    await act(async () => root.render(<Probe type="article" />));
    await flush();
    expect(el.textContent).toBe('ready:article-1');
    await act(async () => root.render(<Probe type="page" />));
    await flush();
    expect(el.textContent).toBe('ready:page-2');
    invalidateSWR('contents:');
    seen.length = 0;
    await act(async () => root.render(<Probe type="article" />));
    await flush();
    expect(seen[0]).toBe('ready:article-1');
    expect(seen).not.toContain('loading');
    expect(el.textContent).toBe('ready:article-3');
    await act(async () => root.unmount());
  });

  it('lỗi không làm hỏng giao diện', async () => {
    listContentsByType.mockResolvedValueOnce({ ok: false, data: null, requestId: 'r1' });
    const el = document.createElement('div');
    document.body.appendChild(el);
    const root = createRoot(el);
    await act(async () => root.render(<Probe type="page" key="x" />));
    await flush();
    expect(['error', 'ready:page-2']).toContain(el.textContent);
    await act(async () => root.unmount());
  });
});
