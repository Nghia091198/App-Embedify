import { describe, expect, it } from 'vitest';
import { filterHistoryByAction } from '@/client/lib/historyTimelineStyle.js';

describe('filterHistoryByAction', () => {
  const items = [
    { id: '1', action: 'added' as const },
    { id: '2', action: 'removed' as const },
    { id: '3', action: 'updated' as const },
  ];

  it('all → giữ nguyên', () => {
    expect(filterHistoryByAction(items, 'all')).toHaveLength(3);
  });

  it('lọc theo action', () => {
    expect(filterHistoryByAction(items, 'added')).toEqual([{ id: '1', action: 'added' }]);
    expect(filterHistoryByAction(items, 'removed')).toEqual([{ id: '2', action: 'removed' }]);
    expect(filterHistoryByAction(items, 'updated')).toEqual([{ id: '3', action: 'updated' }]);
  });
});
