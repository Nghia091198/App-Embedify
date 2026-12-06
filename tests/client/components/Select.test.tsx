// @vitest-environment happy-dom
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { Select, SelectVariant } from '@/client/components/ui/Select';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const OPTIONS = [
  { value: '', label: 'Tất cả' },
  { value: 'a', label: 'Bài viết' },
  { value: 'b', label: 'Trang' },
];

function Harness({ onChange }: { onChange: (value: string) => void }) {
  const [value, setValue] = useState('');
  return (
    <Select
      label="Loại"
      value={value}
      options={OPTIONS}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

async function mount(onChange = vi.fn()) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  await act(async () => root.render(<Harness onChange={onChange} />));
  const trigger = el.querySelector('button') as HTMLButtonElement;
  return { el, root, trigger, onChange };
}

const options = () => [...document.querySelectorAll('[role="option"]')] as HTMLElement[];
const key = (target: Element, k: string) =>
  act(async () => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
  });

describe('Select', () => {
  it('hiện giá trị đang chọn, đóng sẵn, không dùng <select>', async () => {
    const { el, trigger, root } = await mount();
    expect(trigger.textContent).toContain('Tất cả');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector('select')).toBeNull();
    expect(options()).toHaveLength(0);
    await act(async () => root.unmount());
  });

  it('bấm mở danh sách, chọn một mục thì đóng và báo giá trị mới', async () => {
    const { trigger, root, onChange } = await mount();
    await act(async () => trigger.click());
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(options().map((o) => o.querySelector('span')?.textContent)).toEqual(['Tất cả', 'Bài viết', 'Trang']);
    expect(options()[0]?.getAttribute('aria-selected')).toBe('true');
    await act(async () => options()[1]?.click());
    expect(onChange).toHaveBeenCalledWith('a');
    expect(options()).toHaveLength(0);
    expect(trigger.textContent).toContain('Bài viết');
    await act(async () => root.unmount());
  });

  it('chọn lại mục đang chọn thì không gọi onChange', async () => {
    const { trigger, root, onChange } = await mount();
    await act(async () => trigger.click());
    await act(async () => options()[0]?.click());
    expect(onChange).not.toHaveBeenCalled();
    await act(async () => root.unmount());
  });

  it('bàn phím: mũi tên xuống mở, mũi tên di chuyển, Enter chọn', async () => {
    const { trigger, root, onChange } = await mount();
    await key(trigger, 'ArrowDown');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const list = document.querySelector('[role="listbox"]') as HTMLElement;
    await key(list, 'ArrowDown');
    await key(list, 'ArrowDown');
    await key(list, 'Enter');
    expect(onChange).toHaveBeenCalledWith('b');
    expect(options()).toHaveLength(0);
    await act(async () => root.unmount());
  });

  it('Escape đóng danh sách mà không đổi giá trị', async () => {
    const { trigger, root, onChange } = await mount();
    await act(async () => trigger.click());
    await key(document.querySelector('[role="listbox"]') as HTMLElement, 'Escape');
    expect(options()).toHaveLength(0);
    expect(onChange).not.toHaveBeenCalled();
    await act(async () => root.unmount());
  });

  it('bấm ra ngoài thì đóng', async () => {
    const { trigger, root } = await mount();
    await act(async () => trigger.click());
    await act(async () => {
      document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    });
    expect(options()).toHaveLength(0);
    await act(async () => root.unmount());
  });

  it('kiểu chip: nhãn nằm trong nút, đổi màu khi đang lọc', async () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    const root = createRoot(el);
    const render = (active: boolean) =>
      act(async () =>
        root.render(<Select variant={SelectVariant.Chip} label="Loại" value="a" options={OPTIONS} active={active} onChange={vi.fn()} />),
      );
    await render(false);
    const trigger = el.querySelector('button') as HTMLButtonElement;
    expect(trigger.textContent).toContain('Loại:');
    expect(trigger.textContent).toContain('Bài viết');
    expect(trigger.className).not.toContain('bg-primary');
    await render(true);
    expect((el.querySelector('button') as HTMLButtonElement).className).toContain('bg-primary');
    await act(async () => root.unmount());
  });

  it('fullWidth: nút lấp đầy chiều ngang, nhãn trước và mũi tên đẩy sang phải', async () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    const root = createRoot(el);
    await act(async () =>
      root.render(<Select variant={SelectVariant.Chip} label="Nhóm" value="" options={OPTIONS} onChange={vi.fn()} fullWidth />),
    );
    expect(el.firstElementChild?.className).toContain('w-full');
    const trigger = el.querySelector('button') as HTMLButtonElement;
    expect(trigger.className).toContain('w-full');
    expect(trigger.className).not.toContain('max-w-[300px]');
    expect(trigger.textContent).toContain('Nhóm:');
    await act(async () => root.unmount());
  });
});