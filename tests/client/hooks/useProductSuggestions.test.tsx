// @vitest-environment happy-dom
import { act, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getContentSuggestions } = vi.hoisted(() => ({ getContentSuggestions: vi.fn() }));
vi.mock('@/client/services/suggestionsService', () => ({ getContentSuggestions }));

import {
  ANALYZING_NOTICE_DELAY_MS,
  MAX_PREPARING_POLLS,
  PREPARING_POLL_MS,
  SUGGESTIONS_TIMEOUT_MS,
  useProductSuggestions,
  type ProductSuggestions,
} from '@/client/hooks/useProductSuggestions';
import type { ContentRef } from '@/shared/types/widget';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const PAGE: ContentRef = { type: 'page', id: '10' };
const NONE = new Set<string>();

let latest: ProductSuggestions | null = null;
function Probe({ enabled = true, content = PAGE, exclude = NONE, refreshKey = 'a' }: { enabled?: boolean; content?: ContentRef | null; exclude?: ReadonlySet<string>; refreshKey?: string }) {
  const s = useProductSuggestions({ enabled, content, excludeIds: exclude, refreshKey });
  useEffect(() => {
    latest = s;
  });
  return <div>{s.items.map((entry) => entry.product.id).join(',')}</div>;
}

const suggestion = (id: string, matched: string[] = []) => ({
  product: { id, title: `SP ${id}`, handle: id },
  score: matched.length,
  matched,
});
const ok = (ids: string[], basis = 'related') => ({ ok: true, data: { items: ids.map((id) => suggestion(id)), basis, preparing: false } });
const preparing = () => ({ ok: true, data: { items: [], basis: 'recent', preparing: true } });

async function mount(node: React.ReactNode) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  await act(async () => root.render(node));
  return { el, root };
}
const settle = () => act(async () => { await Promise.resolve(); });

describe('useProductSuggestions (gọi server)', () => {
  beforeEach(() => {
    getContentSuggestions.mockReset();
    latest = null;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('chỉ gọi endpoint mới một lần cho một nội dung, trả basis và mục gợi ý', async () => {
    getContentSuggestions.mockResolvedValue(ok(['1', '2'], 'recent'));
    const { el, root } = await mount(<Probe />);
    await settle();
    expect(getContentSuggestions).toHaveBeenCalledTimes(1);
    expect(getContentSuggestions.mock.calls[0]?.[0]).toMatchObject({ content: PAGE, signal: expect.any(AbortSignal) });
    expect(el.textContent).toBe('1,2');
    expect(latest?.basis).toBe('recent');
    expect(latest?.loading).toBe(false);
    await act(async () => root.render(<Probe exclude={new Set(['9'])} />));
    expect(getContentSuggestions).toHaveBeenCalledTimes(1);
    await act(async () => root.unmount());
  });

  it('không gọi khi chưa bật hoặc chưa có nội dung', async () => {
    getContentSuggestions.mockResolvedValue(ok(['1']));
    const first = await mount(<Probe enabled={false} />);
    const second = await mount(<Probe content={null} />);
    await settle();
    expect(getContentSuggestions).not.toHaveBeenCalled();
    await act(async () => first.root.render(<Probe enabled />));
    await settle();
    expect(getContentSuggestions).toHaveBeenCalledTimes(1);
    await act(async () => first.root.unmount());
    await act(async () => second.root.unmount());
  });

  it('lọc bỏ sản phẩm đã nằm trong block của trình soạn và chỉ hiện 6 mục', async () => {
    getContentSuggestions.mockResolvedValue(ok(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']));
    const { el, root } = await mount(<Probe exclude={new Set(['1', '2'])} />);
    await settle();
    expect(el.textContent).toBe('3,4,5,6,7,8');
    await act(async () => root.render(<Probe exclude={new Set(['1', '2', '3'])} />));
    expect(el.textContent).toBe('4,5,6,7,8,9');
    await act(async () => root.unmount());
  });

  it('đổi nội dung thì huỷ request cũ và gọi lại, không dùng kết quả của nội dung cũ', async () => {
    const signals: AbortSignal[] = [];
    getContentSuggestions.mockImplementation(({ signal }: { signal: AbortSignal }) => {
      signals.push(signal);
      return new Promise(() => undefined);
    });
    const { root } = await mount(<Probe />);
    await act(async () => root.render(<Probe content={{ type: 'page', id: '11' }} />));
    expect(getContentSuggestions).toHaveBeenCalledTimes(2);
    expect(signals[0]?.aborted).toBe(true);
    expect(signals[1]?.aborted).toBe(false);
    await act(async () => root.unmount());
    expect(signals[1]?.aborted).toBe(true);
  });

  it('gọi lại khi khoá làm mới đổi (sau khi lưu) và vẫn giữ kết quả cũ trong lúc chờ', async () => {
    getContentSuggestions.mockResolvedValueOnce(ok(['1', '2']));
    const { el, root } = await mount(<Probe refreshKey="a" />);
    await settle();
    getContentSuggestions.mockImplementation(() => new Promise(() => undefined));
    await act(async () => root.render(<Probe refreshKey="b" />));
    expect(getContentSuggestions).toHaveBeenCalledTimes(2);
    expect(el.textContent).toBe('1,2');
    expect(latest?.loading).toBe(false);
    await act(async () => root.unmount());
  });

  it('chờ lâu hơn 1,5 giây thì báo đang phân tích lần đầu; trả nhanh thì không', async () => {
    vi.useFakeTimers();
    let resolve: (value: unknown) => void = () => undefined;
    getContentSuggestions.mockImplementation(() => new Promise((r) => (resolve = r)));
    const { root } = await mount(<Probe />);
    expect(latest?.loading).toBe(true);
    expect(latest?.analyzing).toBe(false);
    await act(async () => {
      vi.advanceTimersByTime(ANALYZING_NOTICE_DELAY_MS);
    });
    expect(latest?.analyzing).toBe(true);
    await act(async () => resolve(ok(['1'])));
    expect(latest?.analyzing).toBe(false);
    expect(latest?.loading).toBe(false);
    expect(latest?.items).toHaveLength(1);
    await act(async () => root.unmount());
  });

  it('request trả nhanh thì không bao giờ bật thông báo phân tích', async () => {
    vi.useFakeTimers();
    getContentSuggestions.mockResolvedValue(ok(['1']));
    const { root } = await mount(<Probe />);
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      vi.advanceTimersByTime(ANALYZING_NOTICE_DELAY_MS * 2);
    });
    expect(latest?.analyzing).toBe(false);
    await act(async () => root.unmount());
  });

  it('lỗi thì báo failed, thử lại gọi lại và nhận kết quả', async () => {
    getContentSuggestions.mockResolvedValueOnce({ ok: false, data: null });
    const { el, root } = await mount(<Probe />);
    await settle();
    expect(latest?.failed).toBe(true);
    expect(latest?.items).toEqual([]);
    getContentSuggestions.mockResolvedValue(ok(['7']));
    await act(async () => latest?.retry());
    await settle();
    expect(latest?.failed).toBe(false);
    expect(el.textContent).toBe('7');
    expect(getContentSuggestions).toHaveBeenCalledTimes(2);
    await act(async () => root.unmount());
  });

  it('quá 30 giây thì huỷ request và báo failed', async () => {
    vi.useFakeTimers();
    let received: AbortSignal | null = null;
    getContentSuggestions.mockImplementation(
      ({ signal }: { signal: AbortSignal }) =>
        new Promise((resolve) => {
          received = signal;
          signal.addEventListener('abort', () => resolve({ ok: false, data: null, error: 'aborted' }));
        }),
    );
    const { root } = await mount(<Probe />);
    await act(async () => {
      vi.advanceTimersByTime(SUGGESTIONS_TIMEOUT_MS);
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect((received as AbortSignal | null)?.aborted).toBe(true);
    expect(latest?.failed).toBe(true);
    expect(latest?.loading).toBe(false);
    await act(async () => root.unmount());
  });

  it('server đang chuẩn bị chỉ mục: giữ trạng thái đang phân tích, tự hỏi lại sau 3 giây, không báo lỗi', async () => {
    vi.useFakeTimers();
    getContentSuggestions.mockResolvedValueOnce(preparing()).mockResolvedValueOnce(preparing()).mockResolvedValue(ok(['9']));
    const { el, root } = await mount(<Probe />);
    await settle();
    expect(latest?.loading).toBe(true);
    expect(latest?.analyzing).toBe(true);
    expect(latest?.failed).toBe(false);
    expect(getContentSuggestions).toHaveBeenCalledTimes(1);
    await act(async () => {
      vi.advanceTimersByTime(PREPARING_POLL_MS);
    });
    await settle();
    expect(getContentSuggestions).toHaveBeenCalledTimes(2);
    expect(latest?.failed).toBe(false);
    await act(async () => {
      vi.advanceTimersByTime(PREPARING_POLL_MS);
    });
    await settle();
    expect(getContentSuggestions).toHaveBeenCalledTimes(3);
    expect(el.textContent).toBe('9');
    expect(latest?.loading).toBe(false);
    await act(async () => root.unmount());
  });

  it('chuẩn bị quá lâu (hết số lần hỏi lại) thì báo failed để người dùng bấm thử lại', async () => {
    vi.useFakeTimers();
    getContentSuggestions.mockResolvedValue(preparing());
    const { root } = await mount(<Probe />);
    await settle();
    for (let poll = 0; poll < MAX_PREPARING_POLLS; poll += 1) {
      await act(async () => {
        vi.advanceTimersByTime(PREPARING_POLL_MS);
      });
      await settle();
    }
    expect(getContentSuggestions).toHaveBeenCalledTimes(MAX_PREPARING_POLLS + 1);
    expect(latest?.failed).toBe(true);
    expect(latest?.loading).toBe(false);
    await act(async () => root.unmount());
  });

  it('gỡ component khi đang chờ hỏi lại thì không gọi thêm', async () => {
    vi.useFakeTimers();
    getContentSuggestions.mockResolvedValue(preparing());
    const { root } = await mount(<Probe />);
    await settle();
    await act(async () => root.unmount());
    vi.advanceTimersByTime(PREPARING_POLL_MS * 3);
    expect(getContentSuggestions).toHaveBeenCalledTimes(1);
  });
});
