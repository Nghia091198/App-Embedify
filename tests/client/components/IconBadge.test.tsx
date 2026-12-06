// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { IconBadge } from '@/client/components/ui/IconBadge';
import { IconMeaning, IconSize, IconTone, TONE_BY_MEANING } from '@/client/components/ui/iconTones';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function render(node: React.ReactElement) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  await act(async () => root.render(node));
  return { el, unmount: () => act(async () => root.unmount()) };
}

const EXPECTED_TONE: Record<IconMeaning, IconTone> = {
  [IconMeaning.Article]: IconTone.Blue,
  [IconMeaning.Edit]: IconTone.Blue,
  [IconMeaning.Move]: IconTone.Blue,
  [IconMeaning.Page]: IconTone.Plum,
  [IconMeaning.Appearance]: IconTone.Plum,
  [IconMeaning.Product]: IconTone.Teal,
  [IconMeaning.Operation]: IconTone.Gold,
  [IconMeaning.Theme]: IconTone.Gold,
  [IconMeaning.Warning]: IconTone.Amber,
  [IconMeaning.OutOfStock]: IconTone.Amber,
  [IconMeaning.Delete]: IconTone.Coral,
  [IconMeaning.Error]: IconTone.Coral,
  [IconMeaning.Add]: IconTone.Green,
  [IconMeaning.PrimaryAction]: IconTone.Brand,
};

describe('ý nghĩa → tông icon', () => {
  it('khớp bảng trong steering', () => {
    expect(TONE_BY_MEANING).toEqual(EXPECTED_TONE);
  });

  it('xoá và thêm không dùng chung tông; sản phẩm hết hàng là amber, nội dung đã xoá là coral', () => {
    expect(TONE_BY_MEANING[IconMeaning.Delete]).not.toBe(TONE_BY_MEANING[IconMeaning.Add]);
    expect(TONE_BY_MEANING[IconMeaning.Delete]).toBe(IconTone.Coral);
    expect(TONE_BY_MEANING[IconMeaning.OutOfStock]).toBe(IconTone.Amber);
  });
});

describe('IconBadge', () => {
  for (const tone of Object.values(IconTone)) {
    it(`tông ${tone}: dùng đúng token nền và icon của tông`, async () => {
      const { el, unmount } = await render(<IconBadge icon="add" tone={tone} />);
      const badge = el.firstElementChild as HTMLElement;
      expect(badge.dataset.tone).toBe(tone);
      expect(badge.className).toContain(`bg-tone-${tone}-bg`);
      expect(badge.className).toContain(`text-tone-${tone}-fg`);
      await unmount();
    });
  }

  it('icon luôn FILL, ô bo 12px, ẩn với trình đọc màn hình', async () => {
    const { el, unmount } = await render(<IconBadge icon="delete" tone={TONE_BY_MEANING[IconMeaning.Delete]} />);
    const badge = el.firstElementChild as HTMLElement;
    const icon = badge.querySelector('.material-symbols-rounded') as HTMLElement;
    expect(icon.textContent).toBe('delete');
    expect(icon.style.fontVariationSettings).toContain("'FILL' 1");
    expect(badge.className).toContain('rounded-xl');
    expect(badge.getAttribute('aria-hidden')).toBe('true');
    await unmount();
  });

  it('kích thước: vừa 40px, nhỏ 32px; mặc định là vừa', async () => {
    const medium = await render(<IconBadge icon="add" tone={IconTone.Green} />);
    expect((medium.el.firstElementChild as HTMLElement).className).toContain('size-10');
    await medium.unmount();
    const small = await render(<IconBadge icon="add" tone={IconTone.Green} size={IconSize.Small} />);
    expect((small.el.firstElementChild as HTMLElement).className).toContain('size-8');
    await small.unmount();
  });

  it('xoá render tông coral, thêm render tông green', async () => {
    const del = await render(<IconBadge icon="delete" tone={TONE_BY_MEANING[IconMeaning.Delete]} />);
    expect((del.el.firstElementChild as HTMLElement).dataset.tone).toBe('coral');
    await del.unmount();
    const add = await render(<IconBadge icon="add" tone={TONE_BY_MEANING[IconMeaning.Add]} />);
    expect((add.el.firstElementChild as HTMLElement).dataset.tone).toBe('green');
    await add.unmount();
  });
});
