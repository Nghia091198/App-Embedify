import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ApiRoute, buildApiPath } from '@/shared/constants/apiRoutes';

const PUBLIC_DIR = path.resolve(__dirname, '../../../public');

describe('ApiRoute — hợp đồng bên ngoài', () => {
  it('path đã đăng ký trên Haravan Partners không đổi', () => {
    expect(ApiRoute.AuthInstall).toBe('/api/auth/install');
    expect(ApiRoute.AuthLogin).toBe('/api/auth/login');
  });

  it('widget-frame.html trên các shop đang chạy gọi đúng ApiRoute.WidgetBlocks', () => {
    const frame = fs.readFileSync(path.join(PUBLIC_DIR, 'widget-frame.html'), 'utf8');
    expect(frame).toContain(ApiRoute.WidgetBlocks);
  });

  it('widget-snippet.js trên các shop đang chạy gửi sự kiện tới đúng ApiRoute.TrackEvents', () => {
    const snippet = fs.readFileSync(path.join(PUBLIC_DIR, 'widget-snippet.js'), 'utf8');
    expect(ApiRoute.TrackEvents).toBe('/api/t/events');
    expect(snippet).toContain(`'${ApiRoute.TrackEvents}'`);
  });

  it('không có 2 hằng số trỏ cùng một path', () => {
    const paths = Object.values(ApiRoute);
    expect(new Set(paths).size).toBe(paths.length);
  });
});

describe('buildApiPath', () => {
  it('điền và encode tham số', () => {
    expect(buildApiPath(ApiRoute.AdminContentBlocks, { type: 'article', id: '12/3' })).toBe(
      '/api/admin/contents/article/12%2F3/blocks',
    );
  });

  it('thiếu tham số → lỗi ngay, không tạo path sai', () => {
    expect(() => buildApiPath(ApiRoute.AdminContentBlocks, { type: 'page' })).toThrow('id');
  });

  it('route không có tham số → giữ nguyên', () => {
    expect(buildApiPath(ApiRoute.AdminConfig, {})).toBe('/api/admin/config');
  });
});
