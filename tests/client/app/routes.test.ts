import { describe, expect, it } from 'vitest';
import {
  applyBlockParam,
  AppRoute,
  breadcrumbsOf,
  isContentEditorPath,
  isContentListPath,
  carryHaravanSearch,
  contentEditorPath,
  contentListPath,
  contentSlugOf,
  isPathUnder,
  normalizeBlockNumber,
  parseBlockNumber,
  parseContentEditorState,
  parseContentSlug,
  parseEditorParams,
  parseSettingsSection,
  resolveLegacyHaravanLink,
  settingsPath,
  SettingsSection,
} from '@/client/app/routes';
import { ContentType } from '@/shared/constants/contentType';

describe('AppRoute', () => {
  it('khoá giá trị path theo bảng route', () => {
    expect(AppRoute).toEqual({
      Root: '/',
      Dashboard: '/dashboard',
      DashboardEvents: '/dashboard/events',
      Content: '/content',
      ContentList: '/content/:type',
      ContentArticle: '/content/articles/:blogId/:articleId',
      ContentPage: '/content/pages/:pageId',
      ContentProduct: '/content/products/:productId',
      History: '/history',
      Plan: '/plan',
      Settings: '/settings',
      SettingsSection: '/settings/:tab',
      About: '/about',
      FoxTheme: '/fox-theme',
    });
  });
});

describe('content slug', () => {
  it('đổi qua lại giữa loại nội dung và slug', () => {
    expect(contentSlugOf(ContentType.Article)).toBe('articles');
    expect(contentSlugOf(ContentType.Page)).toBe('pages');
    expect(contentSlugOf(ContentType.Product)).toBe('products');
    expect(parseContentSlug('articles')).toBe(ContentType.Article);
    expect(parseContentSlug('pages')).toBe(ContentType.Page);
    expect(parseContentSlug('products')).toBe(ContentType.Product);
  });

  it('từ chối slug sai, số ít, rỗng, sai kiểu', () => {
    expect(parseContentSlug('article')).toBeNull();
    expect(parseContentSlug('Articles')).toBeNull();
    expect(parseContentSlug('')).toBeNull();
    expect(parseContentSlug(undefined)).toBeNull();
    expect(parseContentSlug(5)).toBeNull();
  });
});

describe('contentListPath', () => {
  it('dựng path danh sách theo loại', () => {
    expect(contentListPath(ContentType.Article)).toBe('/content/articles');
    expect(contentListPath(ContentType.Page)).toBe('/content/pages');
    expect(contentListPath(ContentType.Product)).toBe('/content/products');
  });
});

describe('contentEditorPath', () => {
  it('dựng path soạn block cho từng loại', () => {
    expect(contentEditorPath({ type: ContentType.Article, id: '5', blogId: '9' })).toBe('/content/articles/9/5');
    expect(contentEditorPath({ type: ContentType.Page, id: '7' })).toBe('/content/pages/7');
    expect(contentEditorPath({ type: ContentType.Product, id: '3' })).toBe('/content/products/3');
  });

  it('bài viết thiếu blog id quay về danh sách bài viết', () => {
    expect(contentEditorPath({ type: ContentType.Article, id: '5' })).toBe('/content/articles');
    expect(contentEditorPath({ type: ContentType.Article, id: '5', blogId: '  ' })).toBe('/content/articles');
  });

  it('mã hoá ký tự đặc biệt trong id', () => {
    expect(contentEditorPath({ type: ContentType.Product, id: 'a/b c' })).toBe('/content/products/a%2Fb%20c');
  });

  it('id rỗng báo lỗi thay vì dựng path sai', () => {
    expect(() => contentEditorPath({ type: ContentType.Product, id: '' })).toThrow();
    expect(() => contentEditorPath({ type: ContentType.Page, id: '   ' })).toThrow();
  });
});

describe('settings', () => {
  it('path mặc định là appearance', () => {
    expect(settingsPath()).toBe('/settings/appearance');
  });

  it('dựng path cho từng tab', () => {
    expect(settingsPath(SettingsSection.ProductCard)).toBe('/settings/product-card');
    expect(settingsPath(SettingsSection.Contact)).toBe('/settings/contact');
    expect(settingsPath(SettingsSection.Theme)).toBe('/settings/theme');
    expect(settingsPath(SettingsSection.Advanced)).toBe('/settings/advanced');
  });

  it('chỉ nhận tab hợp lệ', () => {
    expect(parseSettingsSection('appearance')).toBe('appearance');
    expect(parseSettingsSection('product-card')).toBe('product-card');
    expect(parseSettingsSection('advanced')).toBe('advanced');
    expect(parseSettingsSection('general')).toBeNull();
    expect(parseSettingsSection('')).toBeNull();
    expect(parseSettingsSection(undefined)).toBeNull();
    expect(parseSettingsSection(1)).toBeNull();
  });
});

describe('parseEditorParams', () => {
  it('đọc param từng loại', () => {
    expect(parseEditorParams(ContentType.Article, { blogId: '9', articleId: '5' })).toEqual({
      type: 'article',
      id: '5',
      blogId: '9',
    });
    expect(parseEditorParams(ContentType.Page, { pageId: '7' })).toEqual({ type: 'page', id: '7' });
    expect(parseEditorParams(ContentType.Product, { productId: '3' })).toEqual({ type: 'product', id: '3' });
  });

  it('thiếu hoặc rỗng param thì trả null', () => {
    expect(parseEditorParams(ContentType.Article, { articleId: '5' })).toBeNull();
    expect(parseEditorParams(ContentType.Article, { blogId: '9' })).toBeNull();
    expect(parseEditorParams(ContentType.Article, { blogId: ' ', articleId: '5' })).toBeNull();
    expect(parseEditorParams(ContentType.Page, {})).toBeNull();
    expect(parseEditorParams(ContentType.Product, { productId: '' })).toBeNull();
    expect(parseEditorParams(ContentType.Product, { pageId: '7' })).toBeNull();
  });

  it('bỏ khoảng trắng hai đầu', () => {
    expect(parseEditorParams(ContentType.Product, { productId: ' 3 ' })).toEqual({ type: 'product', id: '3' });
  });
});

describe('parseContentEditorState', () => {
  it('trả object rỗng khi không phải object', () => {
    expect(parseContentEditorState(undefined)).toEqual({});
    expect(parseContentEditorState(null)).toEqual({});
    expect(parseContentEditorState('abc')).toEqual({});
    expect(parseContentEditorState(5)).toEqual({});
  });

  it('giữ các trường đúng kiểu', () => {
    expect(
      parseContentEditorState({ title: 'T', handle: 'h', blogHandle: 'b', thumbnail: 'https://x/y.png' }),
    ).toEqual({ title: 'T', handle: 'h', blogHandle: 'b', thumbnail: 'https://x/y.png' });
    expect(parseContentEditorState({ thumbnail: null })).toEqual({ thumbnail: null });
  });

  it('bỏ trường sai kiểu', () => {
    expect(parseContentEditorState({ title: 1, handle: {}, blogHandle: [], thumbnail: 2 })).toEqual({});
  });
});

describe('parseBlockNumber', () => {
  it('đọc số block từ query', () => {
    expect(parseBlockNumber('?block=2')).toBe(2);
    expect(parseBlockNumber('?orgid=1&block=12')).toBe(12);
  });

  it('bỏ qua giá trị không hợp lệ', () => {
    expect(parseBlockNumber('')).toBeNull();
    expect(parseBlockNumber('?block=')).toBeNull();
    expect(parseBlockNumber('?block=0')).toBeNull();
    expect(parseBlockNumber('?block=-1')).toBeNull();
    expect(parseBlockNumber('?block=abc')).toBeNull();
    expect(parseBlockNumber('?block=2.5')).toBeNull();
    expect(parseBlockNumber('?block=1000')).toBeNull();
  });
});

describe('carryHaravanSearch', () => {
  it('giữ tham số Haravan khác, bỏ tham số nội dung, view, tab, block', () => {
    expect(
      carryHaravanSearch('?product_id=1&orgid=2&shop=a.example&view=history&tab=x&block=3&type=product&id=1'),
    ).toBe('?orgid=2&shop=a.example');
  });

  it('bỏ mọi tên tham số trỏ nội dung', () => {
    expect(
      carryHaravanSearch(
        '?productId=1&articleId=2&pageId=3&contentType=a&contentId=b&content_type=c&content_id=d&blogId=4&blog_id=5&article_id=6&page_id=7',
      ),
    ).toBe('');
  });

  it('bỏ tham số của danh sách nội dung q, status, page', () => {
    expect(carryHaravanSearch('?q=abc&status=empty&page=3&orgid=2')).toBe('?orgid=2');
  });

  it('bỏ tham số của lịch sử type, user, range', () => {
    expect(carryHaravanSearch('?type=article&user=sub%3Aabc&range=30d&orgid=2')).toBe('?orgid=2');
  });

  it('chuỗi rỗng trả rỗng', () => {
    expect(carryHaravanSearch('')).toBe('');
  });
});

describe('resolveLegacyHaravanLink', () => {
  it('?product_id sang màn soạn sản phẩm', () => {
    expect(resolveLegacyHaravanLink('?product_id=1068004597')).toEqual({
      pathname: '/content/products/1068004597',
      search: '',
    });
  });

  it('?article_id và ?blog_id sang màn soạn bài viết', () => {
    expect(resolveLegacyHaravanLink('?article_id=5&blog_id=9')).toEqual({
      pathname: '/content/articles/9/5',
      search: '',
    });
  });

  it('?page_id sang màn soạn trang', () => {
    expect(resolveLegacyHaravanLink('?page_id=1004191902')).toEqual({
      pathname: '/content/pages/1004191902',
      search: '',
    });
  });

  it('?view=history và ?view=settings', () => {
    expect(resolveLegacyHaravanLink('?view=history')).toEqual({ pathname: '/history', search: '' });
    expect(resolveLegacyHaravanLink('?view=settings')).toEqual({ pathname: '/settings/appearance', search: '' });
  });

  it('?view=about và ?tab= cũ', () => {
    expect(resolveLegacyHaravanLink('?view=about')).toEqual({ pathname: '/about', search: '' });
    expect(resolveLegacyHaravanLink('?tab=history')).toEqual({ pathname: '/history', search: '' });
    expect(resolveLegacyHaravanLink('?VIEW=HISTORY')).toEqual({ pathname: '/dashboard', search: '?VIEW=HISTORY' });
    expect(resolveLegacyHaravanLink('?view=%20History%20')).toEqual({ pathname: '/history', search: '' });
  });

  it('giữ các tham số Haravan khác', () => {
    expect(resolveLegacyHaravanLink('?product_id=5&orgid=200000883969&shop=a.example')).toEqual({
      pathname: '/content/products/5',
      search: '?orgid=200000883969&shop=a.example',
    });
    expect(resolveLegacyHaravanLink('?view=history&orgid=2')).toEqual({ pathname: '/history', search: '?orgid=2' });
    expect(resolveLegacyHaravanLink('?orgid=2')).toEqual({ pathname: '/dashboard', search: '?orgid=2' });
  });

  it('view lịch sử thắng tham số nội dung, như tab cũ', () => {
    expect(resolveLegacyHaravanLink('?view=history&product_id=5')).toEqual({ pathname: '/history', search: '' });
  });

  it('giá trị template Haravan chưa render', () => {
    expect(resolveLegacyHaravanLink('?product_id={{id}}?id=1068004573&orgid=200000883969')).toEqual({
      pathname: '/content/products/1068004573',
      search: '?orgid=200000883969',
    });
    expect(resolveLegacyHaravanLink('?article_id={{id}}&id=321&blog_id=456')).toEqual({
      pathname: '/content/articles/456/321',
      search: '',
    });
  });

  it('dạng content_type và content_id', () => {
    expect(resolveLegacyHaravanLink('?content_type=product&content_id=999')).toEqual({
      pathname: '/content/products/999',
      search: '',
    });
    expect(resolveLegacyHaravanLink('?type=page&id=12')).toEqual({ pathname: '/content/pages/12', search: '' });
  });

  it('bài viết thiếu blog_id về danh sách bài viết', () => {
    expect(resolveLegacyHaravanLink('?article_id=5')).toEqual({ pathname: '/content/articles', search: '' });
    expect(resolveLegacyHaravanLink('?article_id=5&orgid=2')).toEqual({
      pathname: '/content/articles',
      search: '?orgid=2',
    });
  });

  it('chỉ có loại nội dung thì sang danh sách', () => {
    expect(resolveLegacyHaravanLink('?type=products')).toEqual({ pathname: '/content/products', search: '' });
    expect(resolveLegacyHaravanLink('?content_type=page')).toEqual({ pathname: '/content/pages', search: '' });
  });

  it('?view=content không có nội dung sang danh sách bài viết', () => {
    expect(resolveLegacyHaravanLink('?view=content')).toEqual({ pathname: '/content/articles', search: '' });
  });

  it('không có tham số hoặc tham số lạ sang tổng quan', () => {
    expect(resolveLegacyHaravanLink('')).toEqual({ pathname: '/dashboard', search: '' });
    expect(resolveLegacyHaravanLink('?foo=bar')).toEqual({ pathname: '/dashboard', search: '?foo=bar' });
    expect(resolveLegacyHaravanLink('?view=unknown')).toEqual({ pathname: '/dashboard', search: '' });
  });

  it('id rỗng hoặc loại sai không dựng route', () => {
    expect(resolveLegacyHaravanLink('?product_id=')).toEqual({ pathname: '/dashboard', search: '' });
    expect(resolveLegacyHaravanLink('?type=abc&id=1')).toEqual({ pathname: '/dashboard', search: '' });
  });

  it('mã hoá id có ký tự đặc biệt', () => {
    expect(resolveLegacyHaravanLink('?product_id=a%2Fb').pathname).toBe('/content/products/a%2Fb');
  });
});

describe('isPathUnder', () => {
  it('khớp đúng path và path con', () => {
    expect(isPathUnder('/content', AppRoute.Content)).toBe(true);
    expect(isPathUnder('/content/articles', AppRoute.Content)).toBe(true);
    expect(isPathUnder('/contents', AppRoute.Content)).toBe(false);
    expect(isPathUnder('/history', AppRoute.Content)).toBe(false);
  });
});

describe('nhận biết trang danh sách và trang soạn block', () => {
  it('danh sách nội dung: /content/<loại>', () => {
    expect(isContentListPath('/content/articles')).toBe(true);
    expect(isContentListPath('/content/products')).toBe(true);
    expect(isContentListPath('/content')).toBe(false);
    expect(isContentListPath('/content/unknown')).toBe(false);
    expect(isContentListPath('/content/pages/5')).toBe(false);
  });

  it('trang soạn block: bài viết, trang, sản phẩm', () => {
    expect(isContentEditorPath('/content/articles/9/5')).toBe(true);
    expect(isContentEditorPath('/content/pages/5')).toBe(true);
    expect(isContentEditorPath('/content/products/7')).toBe(true);
    expect(isContentEditorPath('/content/articles')).toBe(false);
    expect(isContentEditorPath('/dashboard/events/1')).toBe(false);
  });
});

describe('breadcrumbsOf', () => {
  it('trang sự kiện chi tiết: có đường quay về Tổng quan', () => {
    expect(breadcrumbsOf('/dashboard/events')).toEqual([{ label: 'Tổng quan', to: '/dashboard' }, { label: 'Sự kiện chi tiết' }]);
    expect(isPathUnder('/dashboard/events', AppRoute.Dashboard)).toBe(true);
  });

  it('mỗi màn có nhãn riêng', () => {
    expect(breadcrumbsOf('/dashboard')).toEqual([{ label: 'Tổng quan' }]);
    expect(breadcrumbsOf('/history')).toEqual([{ label: 'Lịch sử' }]);
    expect(breadcrumbsOf('/about')).toEqual([{ label: 'Về Embedify' }]);
    expect(breadcrumbsOf('/fox-theme')).toEqual([{ label: 'FOX Theme' }]);
    expect(breadcrumbsOf('/plan')).toEqual([{ label: 'Tài khoản' }, { label: 'Gói dịch vụ' }]);
  });

  it('danh sách nội dung có nhãn loại', () => {
    expect(breadcrumbsOf('/content/products')).toEqual([
      { label: 'Nội dung', to: '/content/products' },
      { label: 'Sản phẩm' },
    ]);
    expect(breadcrumbsOf('/content/articles/9/5')).toEqual([
      { label: 'Nội dung', to: '/content/articles' },
      { label: 'Bài viết' },
    ]);
    expect(breadcrumbsOf('/content/unknown')).toEqual([{ label: 'Nội dung' }]);
  });

  it('thiết lập có nhãn tab', () => {
    expect(breadcrumbsOf('/settings/theme')).toEqual([{ label: 'Cấu hình' }, { label: 'Theme & giỏ hàng' }]);
    expect(breadcrumbsOf('/settings/xyz')).toEqual([{ label: 'Cấu hình' }]);
  });

  it('path lạ trả mảng rỗng', () => {
    expect(breadcrumbsOf('/')).toEqual([]);
    expect(breadcrumbsOf('/nope')).toEqual([]);
  });
});

describe('normalizeBlockNumber', () => {
  it('giữ số hợp lệ trong phạm vi', () => {
    expect(normalizeBlockNumber(1, 3)).toBe(1);
    expect(normalizeBlockNumber(3, 3)).toBe(3);
  });

  it('sai thì về 1: thiếu, 0, âm, vượt số block', () => {
    expect(normalizeBlockNumber(null, 3)).toBe(1);
    expect(normalizeBlockNumber(0, 3)).toBe(1);
    expect(normalizeBlockNumber(-2, 3)).toBe(1);
    expect(normalizeBlockNumber(4, 3)).toBe(1);
    expect(normalizeBlockNumber(999, 1)).toBe(1);
  });

  it('không có block nào thì không có tham số', () => {
    expect(normalizeBlockNumber(2, 0)).toBeNull();
    expect(normalizeBlockNumber(null, 0)).toBeNull();
  });

  it('xoá block làm số đang chọn vượt phạm vi thì chuẩn hoá lại về 1', () => {
    const afterDelete = 2;
    expect(normalizeBlockNumber(3, afterDelete)).toBe(1);
    expect(normalizeBlockNumber(2, afterDelete)).toBe(2);
  });

  it('xoá hết block thì bỏ tham số', () => {
    expect(normalizeBlockNumber(1, 0)).toBeNull();
  });
});

describe('applyBlockParam', () => {
  it('ghi block và giữ tham số khác', () => {
    expect(applyBlockParam('?orgid=2', 3)).toBe('?orgid=2&block=3');
    expect(applyBlockParam('', 1)).toBe('?block=1');
  });

  it('thay giá trị cũ tại chỗ', () => {
    expect(applyBlockParam('?block=2&orgid=9', 4)).toBe('?block=4&orgid=9');
  });

  it('null thì xoá tham số', () => {
    expect(applyBlockParam('?block=2&orgid=9', null)).toBe('?orgid=9');
    expect(applyBlockParam('?block=2', null)).toBe('');
    expect(applyBlockParam('', null)).toBe('');
  });

  it('kết quả đọc lại được bằng parseBlockNumber; giá trị sai trên URL được ghi đè', () => {
    expect(parseBlockNumber(applyBlockParam('?block=abc', normalizeBlockNumber(parseBlockNumber('?block=abc'), 2)))).toBe(1);
    expect(parseBlockNumber(applyBlockParam('?block=7', normalizeBlockNumber(parseBlockNumber('?block=7'), 3)))).toBe(1);
    expect(parseBlockNumber(applyBlockParam('?block=2', normalizeBlockNumber(parseBlockNumber('?block=2'), 3)))).toBe(2);
  });
});
