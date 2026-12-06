import { beforeEach, describe, expect, it, vi } from 'vitest';

const omni = vi.hoisted(() => ({
  blogs: { list: vi.fn() },
  articles: { count: vi.fn() },
  pages: { count: vi.fn() },
  products: { count: vi.fn() },
}));
vi.mock('@/server/haravan/api/client.js', () => ({ createOmniClient: () => omni }));

import { countHaravanContents } from '@/server/haravan/services/contentCounts';

const ok = (data: number) => ({ ok: true, data });
const fail = { ok: false, data: null };

describe('countHaravanContents', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    omni.blogs.list.mockResolvedValue({ ok: true, data: [{ id: 1 }, { id: 2 }] });
    omni.articles.count.mockImplementation(async (blogId: number) => ok(blogId === 1 ? 10 : 13));
    omni.pages.count.mockResolvedValue(ok(9));
    omni.products.count.mockResolvedValue(ok(46));
  });

  it('cộng bài viết của mọi blog, lấy số trang và sản phẩm', async () => {
    expect(await countHaravanContents('tok')).toEqual({ article: 23, page: 9, product: 46 });
    expect(omni.articles.count).toHaveBeenCalledTimes(2);
  });

  it('số 0 vẫn là 0, không bị coi là lỗi', async () => {
    omni.pages.count.mockResolvedValue(ok(0));
    omni.blogs.list.mockResolvedValue({ ok: true, data: [] });
    expect(await countHaravanContents('tok')).toEqual({ article: 0, page: 0, product: 46 });
  });

  it('một loại lỗi thì loại đó là null, các loại khác giữ nguyên', async () => {
    omni.products.count.mockResolvedValue(fail);
    expect(await countHaravanContents('tok')).toEqual({ article: 23, page: 9, product: null });
  });

  it('một blog đếm lỗi thì tổng bài viết là null (không đếm thiếu)', async () => {
    omni.articles.count.mockImplementation(async (blogId: number) => (blogId === 1 ? ok(10) : fail));
    expect((await countHaravanContents('tok')).article).toBeNull();
  });

  it('không lấy được danh sách blog thì bài viết là null', async () => {
    omni.blogs.list.mockResolvedValue(fail);
    expect((await countHaravanContents('tok')).article).toBeNull();
  });
});
