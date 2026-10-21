import { describe, expect, it } from 'vitest';
import {
  firstProductImageFromBlocks,
  mergeBlocksForHistoryThumbs,
  pickHistoryThumbnailForBlock,
  productSnapshotImageUrl,
  resolveHistoryThumbnailCandidates,
} from '@/server/widget/history/historyThumbnail.js';
import { normalizeHaravanImageUrl } from '@/shared/lib/haravanImageUrl.js';

describe('haravanImageUrl', () => {
  it('thêm https cho protocol-relative', () => {
    expect(normalizeHaravanImageUrl('//cdn.hstatic.net/a.jpg')).toBe('https://cdn.hstatic.net/a.jpg');
  });
});

describe('historyThumbnail', () => {
  it('lấy ảnh từ products_cache', () => {
    const url = firstProductImageFromBlocks([
      {
        products_cache: [
          { featured_image: 'https://cdn.example/p.jpg' } as never,
        ],
      },
    ]);
    expect(url).toBe('https://cdn.example/p.jpg');
  });

  it('ưu tiên ảnh block theo block_index', () => {
    const thumb = pickHistoryThumbnailForBlock(
      1,
      null,
      [
        { block_index: 0, products_cache: [{ featured_image: 'https://cdn.example/a.jpg' } as never] },
        { block_index: 1, products_cache: [{ featured_image: 'https://cdn.example/b.jpg' } as never] },
      ],
    );
    expect(thumb).toBe('https://cdn.example/b.jpg');
  });

  it('resolveHistoryThumbnailCandidates', () => {
    expect(resolveHistoryThumbnailCandidates('https://x/y.jpg', [])).toBe('https://x/y.jpg');
  });

  it('mergeBlocksForHistoryThumbs giữ cache block đã xóa (before)', () => {
    const merged = mergeBlocksForHistoryThumbs(
      [
        {
          block_index: 0,
          products_cache: [{ featured_image: 'https://cdn.example/deleted.jpg' } as never],
        },
      ],
      [],
      [],
    );
    expect(pickHistoryThumbnailForBlock(0, null, merged)).toBe('https://cdn.example/deleted.jpg');
  });

  it('productSnapshotImageUrl từ images[0]', () => {
    expect(
      productSnapshotImageUrl({
        featured_image: null,
        images: [{ src: 'https://cdn.example/x.jpg' }],
      } as never),
    ).toBe('https://cdn.example/x.jpg');
  });
});
