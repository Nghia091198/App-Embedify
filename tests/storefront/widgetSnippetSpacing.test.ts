import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const snippet = readFileSync(resolve(__dirname, '../../public/widget-snippet.js'), 'utf8');

function layoutStyleOf(fnName: string): string {
  const start = snippet.indexOf(`function ${fnName}(`);
  expect(start).toBeGreaterThan(-1);
  return snippet.slice(start, start + 600);
}

describe('widget-snippet: khoảng cách quanh iframe trên shop', () => {
  it('iframe sau khi hiện có lề trên và dưới 16px để không dính nội dung bên cạnh', () => {
    expect(layoutStyleOf('wgApplyIframeLayout')).toContain('margin:16px 0;');
  });

  it('iframe đang tải trước (ẩn, cao 1px) không có lề, tránh nhảy bố cục', () => {
    const start = snippet.indexOf('function wgMountIframeInPlace(');
    const mountBody = snippet.slice(start, start + 1200);
    expect(mountBody).toContain('height:1px;min-height:0;margin:0;');
  });
});
