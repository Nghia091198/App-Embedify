import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, '../../src/client/index.css'), 'utf8');
const swiperHook = readFileSync(resolve(__dirname, '../../src/client/hooks/useSwiperPreview.ts'), 'utf8');

describe('xem trước block co giãn theo khung xem trước, không theo cửa sổ', () => {
  it('khung xem trước là container; lưới đổi sang số cột mobile khi khung hẹp', () => {
    expect(css).toMatch(/\.wg-preview-root \{[^}]*container-type: inline-size;[^}]*container-name: wg-preview;/);
    expect(css).toMatch(/@container wg-preview \(max-width: 767px\) \{\s*\.wg-grid\.wg-cols-m-1[\s\S]*?\.wg-grid\.wg-cols-m-2/);
  });

  it('nút thêm giỏ thu gọn theo độ rộng khung giống trên website', () => {
    expect(css).toMatch(/@container wg-preview \(max-width: 992px\) \{\s*\.wg-product-actions/);
  });

  it('slider tính số thẻ theo độ rộng khung', () => {
    expect(swiperHook).toContain("breakpointsBase: 'container'");
  });
});
