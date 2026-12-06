import { describe, expect, it, vi } from 'vitest';
import { createInstalledOrgChecker } from '@/server/widget/tracking/installedOrg';

const MINUTE_MS = 60_000;

function setup(installed: boolean) {
  const clock = { now: 1_000_000 };
  const lookup = vi.fn(async () => installed);
  const checker = createInstalledOrgChecker({ lookup, now: () => clock.now });
  return { clock, lookup, checker };
}

describe('createInstalledOrgChecker', () => {
  it('shop đã cài: cache 5 phút, sau đó hỏi lại', async () => {
    const { clock, lookup, checker } = setup(true);
    expect(await checker.isInstalled('1')).toBe(true);
    clock.now += 5 * MINUTE_MS - 1;
    expect(await checker.isInstalled('1')).toBe(true);
    expect(lookup).toHaveBeenCalledTimes(1);
    clock.now += 2;
    await checker.isInstalled('1');
    expect(lookup).toHaveBeenCalledTimes(2);
  });

  it('shop chưa cài / đã gỡ: chỉ cache 60 giây', async () => {
    const { clock, lookup, checker } = setup(false);
    expect(await checker.isInstalled('1')).toBe(false);
    clock.now += MINUTE_MS - 1;
    expect(await checker.isInstalled('1')).toBe(false);
    expect(lookup).toHaveBeenCalledTimes(1);
    clock.now += 2;
    await checker.isInstalled('1');
    expect(lookup).toHaveBeenCalledTimes(2);
  });

  it('mỗi org tra riêng', async () => {
    const lookup = vi.fn(async (orgId: string) => orgId === '1');
    const checker = createInstalledOrgChecker({ lookup });
    expect(await checker.isInstalled('1')).toBe(true);
    expect(await checker.isInstalled('2')).toBe(false);
    expect(lookup).toHaveBeenCalledTimes(2);
  });

  it('lỗi DB được ném ra, không cache kết quả lỗi', async () => {
    const lookup = vi.fn().mockRejectedValueOnce(new Error('db down')).mockResolvedValueOnce(true);
    const checker = createInstalledOrgChecker({ lookup });
    await expect(checker.isInstalled('1')).rejects.toThrow('db down');
    expect(await checker.isInstalled('1')).toBe(true);
  });
});
