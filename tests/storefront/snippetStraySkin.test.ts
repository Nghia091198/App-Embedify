import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildWidgetPlaceholderSvgDataUri } from '@/shared/lib/haravanWidgetPlaceholder';

const snippet = readFileSync(resolve(__dirname, '../../public/widget-snippet.js'), 'utf8');

function constant(name: string): string {
  const match = snippet.match(new RegExp(`var ${name} = '([^']+)'`));
  expect(match).not.toBeNull();
  return match?.[1] ?? '';
}

describe('widget-snippet: ảnh giữ chỗ bị theme lấy làm ảnh đại diện bài viết', () => {
  it('dấu nhận dạng trong snippet khớp với ảnh giữ chỗ app chèn vào bài', () => {
    const src = buildWidgetPlaceholderSvgDataUri('Sản Phẩm Liên Quan', 'Hiển thị sản phẩm trên website khi xuất bản');
    expect(src.startsWith(constant('WG_SKIN_SRC_PREFIX'))).toBe(true);
    expect(src).toContain(constant('WG_SKIN_SRC_FINGERPRINT'));
  });

  it('ẩn bằng CSS (kể cả ảnh lazy-load), không đụng ảnh giữ chỗ thật còn chờ thay bằng block', () => {
    const start = snippet.indexOf('function wgEnsureStraySkinStyle(');
    const body = snippet.slice(start, start + 900);
    expect(body).toContain("['src', 'data-src', 'data-lazy-src', 'data-original']");
    expect(body).toContain(':not(.wg-block-placeholder):not(.wg-ph-skin)');
    expect(body).toContain('{display:none!important;}');
  });

  it('chạy ngay khi snippet khởi động trên storefront', () => {
    const start = snippet.indexOf('function wgBootInject(');
    expect(snippet.slice(start, start + 300)).toContain('wgEnsureStraySkinStyle();');
  });
});
