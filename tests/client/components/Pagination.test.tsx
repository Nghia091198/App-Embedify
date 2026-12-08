// @vitest-environment happy-dom
import { act, type ComponentProps } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Pagination } from '@/client/components/ui/Pagination';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Props = ComponentProps<typeof Pagination>;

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

async function render(overrides: Partial<Props> = {}) {
  const props: Props = { page: 1, pageSize: 10, itemCount: 10, total: 23, hasMore: true, onChange: vi.fn(), ...overrides };
  await act(async () => root.render(<Pagination {...props} />));
  return props;
}

function summary(): string {
  return host.querySelector('nav[aria-label="Phân trang"] p')?.textContent ?? '';
}

function pageButtons(): string[] {
  return [...host.querySelectorAll('button[aria-label^="Trang "]')]
    .filter((button) => /^Trang \d+$/.test(button.getAttribute('aria-label') ?? ''))
    .map((button) => button.textContent ?? '');
}

function button(label: string): HTMLButtonElement {
  return host.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement;
}

describe('Pagination', () => {
  it('bên trái: "Hiện 1–10 / 23", số đậm', async () => {
    await render();
    expect(summary()).toBe('Hiện 1–10 / 23');
    expect([...host.querySelectorAll('nav p strong')].map((node) => node.textContent)).toEqual(['1–10', '23']);
  });

  it('nút số trang bo góc vuông, trang đang chọn nền màu chính', async () => {
    await render();
    expect(pageButtons()).toEqual(['1', '2', '3']);
    const current = host.querySelector('button[aria-current="page"]');
    expect(current?.textContent).toBe('1');
    expect(current?.className).toContain('bg-primary');
    expect(current?.className).toContain('rounded-lg');
    expect(button('Trang 2').className).toContain('border-outline-variant');
  });

  it('trang đầu khoá nút trước, trang cuối khoá nút sau', async () => {
    await render();
    expect(button('Trang trước').disabled).toBe(true);
    expect(button('Trang sau').disabled).toBe(false);
    await render({ page: 3, itemCount: 3, hasMore: false });
    expect(button('Trang sau').disabled).toBe(true);
    expect(summary()).toBe('Hiện 21–23 / 23');
  });

  it('bấm số trang, trước, sau gọi onChange đúng trang', async () => {
    const props = await render({ page: 2 });
    await act(async () => button('Trang 3').click());
    await act(async () => button('Trang trước').click());
    await act(async () => button('Trang sau').click());
    expect(vi.mocked(props.onChange).mock.calls.map(([page]) => page)).toEqual([3, 1, 3]);
  });

  it('nhiều trang thì rút gọn bằng dấu …', async () => {
    await render({ page: 10, total: 500, itemCount: 10 });
    expect(pageButtons()).toEqual(['1', '9', '10', '11', '50']);
    expect(host.textContent).toContain('…');
  });

  it('21.400 dòng, 20 / trang: trang cuối là 1070 và bấm được', async () => {
    const props = await render({ pageSize: 20, itemCount: 20, total: 21_400, maxPage: 9999 });
    expect(pageButtons()).toEqual(['1', '2', '1070']);
    await act(async () => button('Trang 1070').click());
    expect(props.onChange).toHaveBeenCalledWith(1070);
  });

  it('không cho đi quá trang tối đa mà đường dẫn chấp nhận', async () => {
    await render({ page: 9999, pageSize: 20, itemCount: 20, total: 500_000, hasMore: true, maxPage: 9999 });
    expect(pageButtons().at(-1)).toBe('9999');
    expect(button('Trang sau').disabled).toBe(true);
  });

  it('chưa biết tổng: không có "/ tổng", hiện tới trang kế nếu còn', async () => {
    await render({ page: 2, total: null, hasMore: true });
    expect(summary()).toBe('Hiện 11–20');
    expect(pageButtons()).toEqual(['1', '2', '3']);
  });

  it('có ô chọn số dòng dạng "10 / trang"', async () => {
    const onPageSize = vi.fn();
    await render({ pageSizeControl: { value: 10, options: [10, 20, 50], onChange: onPageSize } });
    const trigger = host.querySelector('nav button[aria-haspopup="listbox"]') as HTMLButtonElement;
    expect(trigger.textContent).toContain('10 / trang');
    await act(async () => trigger.click());
    const option = [...document.querySelectorAll('[role="option"]')].find((node) => node.textContent?.startsWith('50')) as HTMLElement;
    expect(option.textContent).toContain('50 / trang');
    await act(async () => option.click());
    expect(onPageSize).toHaveBeenCalledWith(50);
  });

  it('không truyền ô chọn số dòng thì không hiện', async () => {
    await render();
    expect(host.querySelector('button[aria-haspopup="listbox"]')).toBeNull();
  });
});
