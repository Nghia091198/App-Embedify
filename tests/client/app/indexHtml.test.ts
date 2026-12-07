import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const indexHtml = readFileSync(resolve(__dirname, '../../../index.html'), 'utf8');

describe('index.html', () => {
  it('mặc định giao diện sáng: chỉ tối khi người dùng đã chọn tối, không theo cài đặt hệ điều hành', () => {
    expect(indexHtml).toContain("var dark = stored === 'dark';");
    expect(indexHtml).not.toContain('prefers-color-scheme');
  });

  it('chỉ nạp một bộ icon Material Symbols Rounded', () => {
    expect(indexHtml).toContain('family=Material+Symbols+Rounded');
    expect(indexHtml).not.toContain('Material+Symbols+Outlined');
  });
});
