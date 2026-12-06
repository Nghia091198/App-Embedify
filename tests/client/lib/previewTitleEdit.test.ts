// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { beginPreviewTitleEdit } from '@/client/lib/previewTitleEdit';

let host: HTMLElement;
let label: HTMLElement;
let saveButton: HTMLButtonElement;

beforeEach(() => {
  host = document.createElement('div');
  label = document.createElement('span');
  label.textContent = 'Block sản phẩm 1';
  saveButton = document.createElement('button');
  saveButton.style.display = 'none';
  host.append(label, saveButton);
  document.body.appendChild(host);
});

afterEach(() => {
  host.remove();
});

function start(initial = '', onCommit = vi.fn()) {
  const input = beginPreviewTitleEdit({
    label,
    saveButton,
    initial,
    placeholder: 'Tiêu đề cho block 1',
    inputLabel: 'Tiêu đề hiển thị của block 1',
    onCommit,
  });
  return { input, onCommit };
}

function type(input: HTMLInputElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function press(input: HTMLInputElement, key: string) {
  input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}

const saveVisible = () => saveButton.style.display !== 'none';

describe('beginPreviewTitleEdit: ô nhập', () => {
  it('thay nhãn bằng ô nhập có giá trị cũ, gợi ý, nhãn truy cập và đang được chọn', () => {
    const { input } = start('Gợi ý cho bạn');
    expect(host.contains(label)).toBe(false);
    expect(host.firstElementChild).toBe(input);
    expect(input.value).toBe('Gợi ý cho bạn');
    expect(input.placeholder).toBe('Tiêu đề cho block 1');
    expect(input.getAttribute('aria-label')).toBe('Tiêu đề hiển thị của block 1');
    expect(document.activeElement).toBe(input);
  });

  it('bo góc lớn, viền nhạt (outline-variant), không viền đen', () => {
    const { input } = start('');
    expect(input.className).toContain('rounded-lg');
    expect(input.className).toContain('border-outline-variant');
    expect(input.className).not.toMatch(/(^|\s)border-primary(\s|$)/);
    expect(input.className).not.toMatch(/(^|\s)rounded(\s|$)/);
  });

  it('phím gõ trong ô nhập không nổi lên khung xem trước', () => {
    const onKey = vi.fn();
    host.addEventListener('keydown', onKey);
    const { input } = start('');
    press(input, 'a');
    expect(onKey).not.toHaveBeenCalled();
  });
});

describe('beginPreviewTitleEdit: icon lưu chỉ hiện khi khác tiêu đề cũ', () => {
  it('mới mở chưa đổi gì thì ẩn icon lưu', () => {
    start('Cũ');
    expect(saveVisible()).toBe(false);
  });

  it('gõ khác tiêu đề cũ thì hiện icon lưu; gõ lại đúng như cũ thì ẩn', () => {
    const { input } = start('Cũ');
    type(input, 'Mới');
    expect(saveVisible()).toBe(true);
    type(input, 'Cũ');
    expect(saveVisible()).toBe(false);
  });

  it('chỉ thêm hoặc bớt khoảng trắng đầu cuối thì không tính là khác', () => {
    const { input } = start('Cũ');
    type(input, '  Cũ  ');
    expect(saveVisible()).toBe(false);
  });

  it('tiêu đề cũ rỗng: gõ chữ thì hiện, xoá hết thì ẩn', () => {
    const { input } = start('');
    type(input, 'A');
    expect(saveVisible()).toBe(true);
    type(input, '');
    expect(saveVisible()).toBe(false);
  });

  it('xoá hết chữ của tiêu đề cũ là khác → hiện icon lưu, lưu chuỗi rỗng', () => {
    const { input, onCommit } = start('Có chữ');
    type(input, '');
    expect(saveVisible()).toBe(true);
    saveButton.click();
    expect(onCommit).toHaveBeenCalledExactlyOnceWith('');
  });

  it('không có nút lưu (null) vẫn chạy bình thường', () => {
    const onCommit = vi.fn();
    const input = beginPreviewTitleEdit({ label, saveButton: null, initial: '', placeholder: '', inputLabel: 'x', onCommit });
    type(input, 'A');
    press(input, 'Enter');
    expect(onCommit).toHaveBeenCalledExactlyOnceWith('A');
  });
});

describe('beginPreviewTitleEdit: lưu và huỷ', () => {
  it('bấm icon lưu: lưu giá trị đã cắt khoảng trắng, trả nhãn về, ẩn icon', () => {
    const { input, onCommit } = start('');
    type(input, '  Sản phẩm nổi bật  ');
    saveButton.click();
    expect(onCommit).toHaveBeenCalledExactlyOnceWith('Sản phẩm nổi bật');
    expect(host.contains(label)).toBe(true);
    expect(host.contains(input)).toBe(false);
    expect(saveVisible()).toBe(false);
  });

  it('Enter khi đã khác thì lưu như bấm icon', () => {
    const { input, onCommit } = start('');
    type(input, 'Bán chạy');
    press(input, 'Enter');
    expect(onCommit).toHaveBeenCalledExactlyOnceWith('Bán chạy');
    expect(host.contains(label)).toBe(true);
  });

  it('Enter khi chưa khác thì chỉ đóng, không lưu', () => {
    const { input, onCommit } = start('Giữ nguyên');
    press(input, 'Enter');
    expect(onCommit).not.toHaveBeenCalled();
    expect(host.contains(label)).toBe(true);
  });

  it('Escape huỷ, không lưu, ẩn icon', () => {
    const { input, onCommit } = start('Cũ');
    type(input, 'Mới');
    press(input, 'Escape');
    expect(onCommit).not.toHaveBeenCalled();
    expect(host.contains(label)).toBe(true);
    expect(saveVisible()).toBe(false);
  });

  it('bấm ra ngoài (blur) khi đã khác thì KHÔNG tự lưu và vẫn giữ ô nhập cùng icon lưu', () => {
    const { input, onCommit } = start('Cũ');
    type(input, 'Mới');
    input.dispatchEvent(new FocusEvent('blur'));
    expect(onCommit).not.toHaveBeenCalled();
    expect(host.contains(input)).toBe(true);
    expect(saveVisible()).toBe(true);
    saveButton.click();
    expect(onCommit).toHaveBeenCalledExactlyOnceWith('Mới');
  });

  it('blur khi chưa khác thì đóng ô nhập', () => {
    const { input, onCommit } = start('Cũ');
    input.dispatchEvent(new FocusEvent('blur'));
    expect(onCommit).not.toHaveBeenCalled();
    expect(host.contains(label)).toBe(true);
  });

  it('lưu xong thì bấm icon lần nữa không lưu lại', () => {
    const { input, onCommit } = start('');
    type(input, 'A');
    saveButton.click();
    saveButton.click();
    press(input, 'Enter');
    expect(onCommit).toHaveBeenCalledTimes(1);
  });
});
