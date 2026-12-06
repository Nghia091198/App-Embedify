import { describe, expect, it, vi } from 'vitest';

vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { emitProductChange, onProductChange } from '@/server/haravan/webhook/productEvents';
import { logger } from '@/server/lib/logger.js';

describe('productEvents', () => {
  it('gửi sự kiện cho mọi bộ lắng nghe', () => {
    const a = vi.fn();
    const b = vi.fn();
    const stopA = onProductChange(a);
    const stopB = onProductChange(b);
    emitProductChange({ kind: 'invalidate', orgId: 'org1' });
    expect(a).toHaveBeenCalledWith({ kind: 'invalidate', orgId: 'org1' });
    expect(b).toHaveBeenCalledTimes(1);
    stopA();
    stopB();
  });

  it('huỷ đăng ký thì không nhận nữa', () => {
    const listener = vi.fn();
    const stop = onProductChange(listener);
    stop();
    emitProductChange({ kind: 'delete', orgId: 'org1', productId: '1' });
    expect(listener).not.toHaveBeenCalled();
  });

  it('một bộ lắng nghe lỗi không chặn bộ khác và không ném ra webhook', () => {
    const bad = vi.fn(() => {
      throw new Error('secret@mail.com');
    });
    const good = vi.fn();
    const stopBad = onProductChange(bad);
    const stopGood = onProductChange(good);
    expect(() => emitProductChange({ kind: 'invalidate', orgId: 'org1' })).not.toThrow();
    expect(good).toHaveBeenCalledTimes(1);
    expect(vi.mocked(logger.warn)).toHaveBeenCalled();
    stopBad();
    stopGood();
  });
});
