// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FeedbackStatusBar } from '@/client/components/support/FeedbackStatusBar';
import { FEEDBACK_STATUS_LABEL } from '@/client/content/feedbackStatus';
import { FeedbackStatus } from '@/shared/constants/opsHub';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

const buttonByText = (text: string) => [...host.querySelectorAll('button')].find((button) => button.textContent === text);

describe('FeedbackStatusBar', () => {
  it('hiện tiêu đề góp ý và nhãn trạng thái; chưa tới lượt shop thì không có nút xác nhận', async () => {
    await act(async () => root.render(<FeedbackStatusBar feedback={{ id: 'fb', title: 'Lỗi block', status: FeedbackStatus.InProgress }} confirming={false} onConfirm={vi.fn()} />));
    expect(host.textContent).toContain('Lỗi block');
    expect(host.querySelector('[data-feedback-status]')?.textContent).toBe(FEEDBACK_STATUS_LABEL[FeedbackStatus.InProgress]);
    expect(buttonByText('Đã ổn')).toBeUndefined();
  });

  it('chờ shop xác nhận: có nút "Đã ổn" và "Vẫn còn lỗi"', async () => {
    const onConfirm = vi.fn();
    await act(async () => root.render(<FeedbackStatusBar feedback={{ id: 'fb', title: 'Lỗi block', status: FeedbackStatus.AwaitingShopConfirm }} confirming={false} onConfirm={onConfirm} />));
    await act(async () => buttonByText('Đã ổn')?.click());
    await act(async () => buttonByText('Vẫn còn lỗi')?.click());
    expect(onConfirm.mock.calls).toEqual([[true], [false]]);
  });
});
