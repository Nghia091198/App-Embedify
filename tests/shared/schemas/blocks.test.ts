import { describe, expect, it } from 'vitest';
import { saveBlocksRequestSchema } from '@/shared/schemas/blocks';

describe('saveBlocksRequestSchema', () => {
  it('chỉ có trường bắt buộc → hợp lệ, trường tuỳ chọn lấy mặc định', () => {
    const r = saveBlocksRequestSchema.safeParse({ content_type: 'page', content_id: '5', blocks: [] });
    expect(r.success).toBe(true);
    expect(r.data).toEqual({
      content_type: 'page',
      content_id: '5',
      blog_id: undefined,
      content_title: '',
      content_thumbnail: '',
      touch_haravan: undefined,
      blocks: [],
    });
  });

  it('content_id dạng số được nhận; blog_id rỗng → undefined; tiêu đề được trim', () => {
    const r = saveBlocksRequestSchema.parse({
      content_type: 'article',
      content_id: 123,
      blog_id: '  ',
      content_title: '  Bài viết  ',
      blocks: [{}],
    });
    expect(r).toMatchObject({ content_id: '123', blog_id: undefined, content_title: 'Bài viết' });
  });

  it('thiếu / sai trường bắt buộc → không hợp lệ (kèm đường dẫn lỗi để ghi log)', () => {
    const r = saveBlocksRequestSchema.safeParse({ content_type: 'collection', content_id: '', blocks: 'x' });
    expect(r.success).toBe(false);
    const paths = r.error?.issues.map((i) => i.path.join('.'));
    expect(paths).toEqual(expect.arrayContaining(['content_type', 'content_id', 'blocks']));
  });

  it('touch_haravan sai kiểu → bỏ qua (undefined), không loại request', () => {
    const r = saveBlocksRequestSchema.parse({ content_type: 'page', content_id: '1', blocks: [], touch_haravan: 'no' });
    expect(r.touch_haravan).toBeUndefined();
  });
});
