import { describe, expect, it } from 'vitest';
import { lastMessageId, mergeMessages, unreadSupportCount } from '@/client/utils/supportMessages';
import type { SupportMessage } from '@/shared/types/support';

const m = (id: number, sender: SupportMessage['sender'] = 'merchant'): SupportMessage => ({ id, sender, body: `tin ${id}`, created_at: '2026-12-08T01:00:00.000Z' });

describe('tin nhắn hỗ trợ', () => {
  it('gộp tin mới vào, bỏ trùng theo id, xếp cũ → mới', () => {
    expect(mergeMessages([m(1), m(3)], [m(3), m(2), m(4)]).map((x) => x.id)).toEqual([1, 2, 3, 4]);
  });

  it('không có tin mới thì giữ nguyên', () => {
    expect(mergeMessages([m(1)], []).map((x) => x.id)).toEqual([1]);
  });

  it('chỉ đếm tin của hỗ trợ mới hơn tin đã xem là chưa đọc', () => {
    const messages = [m(1, 'support'), m(2, 'merchant'), m(3, 'support'), m(4, 'support')];
    expect(unreadSupportCount(messages, 1)).toBe(2);
    expect(unreadSupportCount(messages, 4)).toBe(0);
  });

  it('id tin cuối cùng', () => {
    expect(lastMessageId([m(1), m(9)])).toBe(9);
    expect(lastMessageId([])).toBeUndefined();
  });
});
