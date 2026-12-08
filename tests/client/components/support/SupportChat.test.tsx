// @vitest-environment happy-dom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getSupportMessages, sendSupportMessage } = vi.hoisted(() => ({ getSupportMessages: vi.fn(), sendSupportMessage: vi.fn() }));
vi.mock('@/client/services/supportService', () => ({ getSupportMessages, sendSupportMessage }));

import { SupportChat } from '@/client/components/support/SupportChat';
import { SupportSendError } from '@/client/hooks/useSupportChat';
import { SUPPORT_POLL_CLOSED_MS, SUPPORT_POLL_OPEN_MS } from '@/shared/constants/support';
import type { SupportMessage } from '@/shared/types/support';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const msg = (id: number, sender: SupportMessage['sender'], body: string): SupportMessage => ({ id, sender, body, created_at: '2026-12-08T01:30:00.000Z' });
const ok = <T,>(data: T) => ({ ok: true, status: 200, data });
const listOf = (messages: SupportMessage[], enabled = true) => ok({ enabled, messages });

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
});

async function mount(stackedAbove?: ReactNode) {
  await act(async () => root.render(<SupportChat stackedAbove={stackedAbove} />));
  await act(async () => {
    await Promise.resolve();
  });
}

const launcher = () => host.querySelector('button[aria-expanded]') as HTMLButtonElement;
const dialog = () => host.querySelector('[role="dialog"][aria-label="Chat hỗ trợ"]');
const bubbles = () => [...host.querySelectorAll('ol[aria-label="Tin nhắn"] li[data-sender]')].map((li) => `${li.getAttribute('data-sender')}:${li.querySelector('p')?.textContent}`);

async function type(text: string) {
  const area = host.querySelector('textarea') as HTMLTextAreaElement;
  const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
  await act(async () => {
    setValue?.call(area, text);
    area.dispatchEvent(new Event('input', { bubbles: true }));
  });
  return area;
}

describe('SupportChat', () => {
  it('chưa cấu hình Telegram (enabled false) thì không hiện gì', async () => {
    getSupportMessages.mockResolvedValue(listOf([], false));
    await mount();
    expect(launcher()).toBeNull();
  });

  it('nút tròn mở khung chat, hiện lời chào khi chưa có tin', async () => {
    getSupportMessages.mockResolvedValue(listOf([]));
    await mount();
    expect(dialog()).toBeNull();
    await act(async () => launcher().click());
    expect(dialog()).not.toBeNull();
    expect(dialog()?.textContent).toContain('Bạn cần hỗ trợ gì?');
  });

  it('hiện tin của shop bên phải, tin hỗ trợ bên trái theo thứ tự', async () => {
    getSupportMessages.mockResolvedValue(listOf([msg(1, 'merchant', 'Cần giúp'), msg(2, 'support', 'Chào shop')]));
    await mount();
    await act(async () => launcher().click());
    expect(bubbles()).toEqual(['merchant:Cần giúp', 'support:Chào shop']);
  });

  it('gửi tin: gọi server, thêm vào khung, xoá ô nhập', async () => {
    getSupportMessages.mockResolvedValue(listOf([]));
    sendSupportMessage.mockResolvedValue(ok({ message: msg(5, 'merchant', 'Gắn block thế nào?') }));
    await mount();
    await act(async () => launcher().click());
    const area = await type('Gắn block thế nào?');
    await act(async () => (host.querySelector('button[aria-label="Gửi tin nhắn"]') as HTMLButtonElement).click());
    expect(sendSupportMessage).toHaveBeenCalledWith('Gắn block thế nào?');
    expect(bubbles()).toEqual(['merchant:Gắn block thế nào?']);
    expect(area.value).toBe('');
  });

  it('Enter để gửi, Shift+Enter thì không gửi', async () => {
    getSupportMessages.mockResolvedValue(listOf([]));
    sendSupportMessage.mockResolvedValue(ok({ message: msg(6, 'merchant', 'hi') }));
    await mount();
    await act(async () => launcher().click());
    const area = await type('hi');
    await act(async () => area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true })));
    expect(sendSupportMessage).not.toHaveBeenCalled();
    await act(async () => area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
    expect(sendSupportMessage).toHaveBeenCalledTimes(1);
  });

  it('gửi lỗi thì báo lỗi, giữ nguyên nội dung; gửi quá nhanh thì báo riêng', async () => {
    getSupportMessages.mockResolvedValue(listOf([]));
    sendSupportMessage.mockResolvedValueOnce({ ok: false, status: 503, data: null }).mockResolvedValueOnce({ ok: false, status: 429, data: null });
    await mount();
    await act(async () => launcher().click());
    const area = await type('Xin chào');
    const sendButton = host.querySelector('button[aria-label="Gửi tin nhắn"]') as HTMLButtonElement;
    await act(async () => sendButton.click());
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(SupportSendError.Failed);
    expect(area.value).toBe('Xin chào');
    await act(async () => sendButton.click());
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(SupportSendError.RateLimited);
  });

  it('khung đóng: có tin trả lời mới thì hiện số chưa đọc; mở ra thì hết', async () => {
    vi.useFakeTimers();
    getSupportMessages.mockResolvedValueOnce(listOf([msg(1, 'merchant', 'Hỏi')])).mockResolvedValue(listOf([msg(2, 'support', 'Trả lời')]));
    await mount();
    expect(host.querySelector('[aria-label="1 tin mới"]')).toBeNull();
    await act(async () => {
      vi.advanceTimersByTime(SUPPORT_POLL_CLOSED_MS);
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(getSupportMessages).toHaveBeenLastCalledWith(1);
    expect(host.querySelector('[aria-label="1 tin mới"]')).not.toBeNull();
    await act(async () => launcher().click());
    expect(host.querySelector('[aria-label="1 tin mới"]')).toBeNull();
    expect(window.localStorage.getItem('embedify.support.lastSeenId')).toBe('2');
  });

  it('khung mở thì tải tin mới nhanh hơn (5 giây)', async () => {
    vi.useFakeTimers();
    getSupportMessages.mockResolvedValue(listOf([]));
    await mount();
    await act(async () => launcher().click());
    const before = getSupportMessages.mock.calls.length;
    await act(async () => {
      vi.advanceTimersByTime(SUPPORT_POLL_OPEN_MS);
    });
    expect(getSupportMessages.mock.calls.length).toBeGreaterThan(before);
  });

  describe('nút neo góc phải', () => {
    const guide = <button type="button" aria-label="Hướng dẫn sử dụng" />;
    const guideButton = () => host.querySelector('button[aria-label="Hướng dẫn sử dụng"]');

    it('hover nút chat hiện thẻ "Chat với chúng tôi"; mở chat thì ẩn thẻ', async () => {
      getSupportMessages.mockResolvedValue(listOf([]));
      await mount();
      expect(launcher().querySelector('[data-fab-label]')?.textContent).toBe('Chat với chúng tôi');
      expect(launcher().querySelector('[data-fab-label]')?.getAttribute('aria-hidden')).toBe('true');
      expect(launcher().className).toContain('size-14');
      expect(launcher().querySelector('[data-fab-ring]')).not.toBeNull();
      await act(async () => launcher().click());
      expect(launcher().querySelector('[data-fab-label]')).toBeNull();
    });

    it('nút hướng dẫn nằm ngay trên nút chat, cùng cột neo góc phải', async () => {
      getSupportMessages.mockResolvedValue(listOf([]));
      await mount(guide);
      const stack = launcher().parentElement;
      expect(stack?.className).toContain('fixed');
      expect(guideButton()?.nextElementSibling).toBe(launcher());
    });

    it('mở khung chat thì nút hướng dẫn nhường chỗ, đóng lại thì hiện lại', async () => {
      getSupportMessages.mockResolvedValue(listOf([]));
      await mount(guide);
      await act(async () => launcher().click());
      expect(guideButton()).toBeNull();
      await act(async () => launcher().click());
      expect(guideButton()).not.toBeNull();
    });

    it('chưa bật chat vẫn hiện nút hướng dẫn ở góc phải', async () => {
      getSupportMessages.mockResolvedValue(listOf([], false));
      await mount(guide);
      expect(launcher()).toBeNull();
      expect(guideButton()?.parentElement?.className).toContain('fixed');
    });
  });
});
