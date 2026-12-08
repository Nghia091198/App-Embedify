import { describe, expect, it } from 'vitest';
import {
  actorInitials,
  actorLabelOf,
  buildHistoryTree,
  canOpenContent,
  formatDayDate,
  formatDayLabel,
  mergeHistoryItems,
} from '@/client/lib/historyTree';
import { userOptionsOf } from '@/client/lib/historyUserOptions';
import type { HistoryItem } from '@/shared/types/widget';

const NOW = new Date('2026-11-18T05:00:00.000Z');
const VN = 'Asia/Ho_Chi_Minh';

function item(id: string, createdAt: string, overrides: Partial<HistoryItem> = {}): HistoryItem {
  return {
    id,
    content_type: 'page',
    content_id: '1',
    content_blog_id: null,
    content_title: 'Trang 1',
    action: 'removed',
    block_index: 0,
    block_label: 'B',
    actor: { key: 'sub:s1', name: 'An', email: 'an@x.co' },
    product_changes: [],
    setting_changes: [],
    created_at: createdAt,
    ...overrides,
  };
}

describe('buildHistoryTree', () => {
  it('mỗi nội dung có danh sách người thao tác không trùng, giữ thứ tự gặp đầu tiên', () => {
    const tree = buildHistoryTree(
      [
        item('3', '2026-11-18T03:30:00.000Z'),
        item('2', '2026-11-18T03:00:00.000Z', { actor: { key: 'sub:s2', name: 'Bình', email: 'binh@x.co' } }),
        item('1', '2026-11-18T02:00:00.000Z'),
      ],
      { now: NOW, timeZone: VN },
    );
    expect(tree[0]?.contents[0]?.actors).toEqual([
      { label: 'An', email: 'an@x.co' },
      { label: 'Bình', email: 'binh@x.co' },
    ]);
  });

  it('không có item thì rỗng', () => {
    expect(buildHistoryTree([], { now: NOW, timeZone: VN })).toEqual([]);
  });

  it('gom theo ngày rồi theo nội dung, nhãn Hôm nay / Hôm qua / thứ', () => {
    const tree = buildHistoryTree(
      [
        item('4', '2026-11-18T03:30:00.000Z'),
        item('3', '2026-11-18T02:00:00.000Z', { content_id: '2', content_title: 'Trang 2' }),
        item('2', '2026-11-17T08:00:00.000Z'),
        item('1', '2026-11-15T08:00:00.000Z'),
      ],
      { now: NOW, timeZone: VN },
    );
    expect(tree.map((d) => [d.label, d.changeCount, d.contents.length])).toEqual([
      ['Hôm nay', 2, 2],
      ['Hôm qua', 1, 1],
      ['Chủ nhật, 15/11', 1, 1],
    ]);
    expect(tree[0]?.contents.map((c) => c.title)).toEqual(['Trang 1', 'Trang 2']);
    expect(tree[0]?.contents[0]?.rows[0]).toMatchObject({ time: '10:30', actorLabel: 'An', actorEmail: 'an@x.co' });
  });

  it('múi giờ quyết định ngày: 20:00 UTC đã sang hôm sau ở Việt Nam', () => {
    const tree = buildHistoryTree([item('1', '2026-11-17T20:00:00.000Z')], { now: NOW, timeZone: VN });
    expect(tree[0]?.key).toBe('2026-11-18');
    expect(tree[0]?.contents[0]?.rows[0]?.time).toBe('03:00');
    const utc = buildHistoryTree([item('1', '2026-11-17T20:00:00.000Z')], { now: NOW, timeZone: 'UTC' });
    expect(utc[0]?.key).toBe('2026-11-17');
  });

  it('một dòng DB sinh nhiều dòng hiển thị và tính vào số thay đổi', () => {
    const tree = buildHistoryTree(
      [
        item('1', '2026-11-18T03:00:00.000Z', {
          action: 'updated',
          setting_changes: [
            { type: 'setting_changed', field: 'title', from: null, to: 'A' },
            { type: 'setting_changed', field: 'grid_gap_px', from: 12, to: 16 },
          ],
        }),
      ],
      { now: NOW, timeZone: VN },
    );
    expect(tree[0]?.changeCount).toBe(2);
    expect(tree[0]?.contents[0]?.rows).toHaveLength(2);
  });

  it('người sửa không rõ', () => {
    const tree = buildHistoryTree([item('1', '2026-11-18T03:00:00.000Z', { actor: null })], { now: NOW, timeZone: VN });
    expect(tree[0]?.contents[0]?.rows[0]).toMatchObject({ actorLabel: 'Không rõ người sửa', actorEmail: null });
  });

  it('bỏ qua thời gian sai', () => {
    expect(buildHistoryTree([item('1', 'không phải ngày')], { now: NOW, timeZone: VN })).toEqual([]);
  });

  it('bài viết: mở được khi có blog id ở bất kỳ dòng nào của nhóm', () => {
    const base = { content_type: 'article' as const, content_id: '5' };
    const without = buildHistoryTree([item('1', '2026-11-18T03:00:00.000Z', base)], { now: NOW, timeZone: VN });
    expect(without[0]?.contents[0]?.canOpen).toBe(false);
    const mixed = buildHistoryTree(
      [item('2', '2026-11-18T04:00:00.000Z', base), item('1', '2026-11-18T03:00:00.000Z', { ...base, content_blog_id: '9' })],
      { now: NOW, timeZone: VN },
    );
    expect(mixed[0]?.contents[0]).toMatchObject({ canOpen: true, blogId: '9' });
  });
});

describe('formatDayLabel', () => {
  const today = { year: 2026, month: 11, day: 18, hour: 0, minute: 0 };
  it('khác năm thì có năm', () => {
    expect(formatDayLabel({ year: 2025, month: 12, day: 31, hour: 0, minute: 0 }, today)).toBe('Thứ Tư, 31/12/2025');
  });
  it('qua ranh giới tháng vẫn là hôm qua', () => {
    expect(formatDayLabel({ year: 2026, month: 10, day: 31, hour: 0, minute: 0 }, { ...today, month: 11, day: 1 })).toBe('Hôm qua');
  });
});

describe('ngày ghi chú rõ ràng', () => {
  it('Hôm nay và Hôm qua kèm ngày đầy đủ, ngày xa hơn thì không lặp lại', () => {
    const tree = buildHistoryTree(
      [
        item('3', '2026-11-18T03:00:00.000Z'),
        item('2', '2026-11-17T08:00:00.000Z'),
        item('1', '2026-11-15T08:00:00.000Z'),
      ],
      { now: NOW, timeZone: VN },
    );
    expect(tree.map((d) => [d.label, d.dateText])).toEqual([
      ['Hôm nay', 'Thứ Tư, 18/11/2026'],
      ['Hôm qua', 'Thứ Ba, 17/11/2026'],
      ['Chủ nhật, 15/11', null],
    ]);
  });

  it('formatDayDate luôn có năm', () => {
    expect(formatDayDate({ year: 2026, month: 1, day: 5 })).toBe('Thứ Hai, 05/01/2026');
  });
});

describe('actorInitials', () => {
  it('lấy chữ đầu của từ đầu và từ cuối, bỏ phần sau @', () => {
    expect(actorInitials('Nguyễn Văn An')).toBe('NA');
    expect(actorInitials('an.nguyen@tyt.vn')).toBe('AN');
    expect(actorInitials('minh')).toBe('M');
    expect(actorInitials('Không rõ người sửa')).toBe('KS');
  });

  it('chuỗi rỗng hoặc toàn ký tự đặc biệt thì ?', () => {
    expect(actorInitials('')).toBe('?');
    expect(actorInitials('---')).toBe('?');
  });
});
describe('canOpenContent', () => {
  it('page và product luôn mở được, article cần blog id', () => {
    expect(canOpenContent('page', null)).toBe(true);
    expect(canOpenContent('product', null)).toBe(true);
    expect(canOpenContent('article', null)).toBe(false);
    expect(canOpenContent('article', '9')).toBe(true);
  });
});

describe('mergeHistoryItems', () => {
  it('nối trang mới và bỏ dòng trùng id', () => {
    const a = item('1', '2026-11-18T03:00:00.000Z');
    const b = item('2', '2026-11-18T02:00:00.000Z');
    expect(mergeHistoryItems([a], [a, b]).map((i) => i.id)).toEqual(['1', '2']);
  });
});

describe('actorLabelOf và userOptionsOf', () => {
  it('ưu tiên tên, rồi email, rồi không rõ', () => {
    expect(actorLabelOf({ key: 'k', name: 'An', email: 'a@x.co' })).toBe('An');
    expect(actorLabelOf({ key: 'k', name: ' ', email: 'a@x.co' })).toBe('a@x.co');
    expect(actorLabelOf(null)).toBe('Không rõ người sửa');
  });

  it('thêm lựa chọn cho người đang lọc nhưng không có trong danh sách', () => {
    expect(userOptionsOf([{ key: 'sub:1', name: 'An', email: null }], 'sub:9')).toEqual([
      { key: 'sub:1', label: 'An' },
      { key: 'sub:9', label: 'Không rõ người sửa' },
    ]);
    expect(userOptionsOf([], undefined)).toEqual([]);
  });
});
