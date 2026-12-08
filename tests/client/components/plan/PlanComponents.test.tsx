// @vitest-environment happy-dom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BlockList } from '@/client/components/editor/BlockList';
import { EditorTopBar } from '@/client/components/editor/EditorTopBar';
import { AppDrawer } from '@/client/components/layout/AppDrawer';
import { PlanStatusBarHost } from '@/client/components/plan/PlanStatusBarHost';
import type { PlanResource } from '@/client/hooks/usePlanResource';
import { PlanPage } from '@/client/pages/PlanPage';
import { PlanContext } from '@/client/stores/planStore';
import { PLAN_LIMITS, PlanId, PlanStatus } from '@/shared/constants/plans';
import { APP_LISTING_URL } from '@/client/content/links';
import type { AdminPlanResponse } from '@/shared/types/adminApi';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const themeFamily = vi.hoisted(() => ({ value: 'FOX' as string | null }));
vi.mock('@/client/services/themeService', () => ({
  getThemeStatus: vi.fn(async () => ({
    ok: true,
    data: {
      declaration: themeFamily.value ? { family: themeFamily.value, version: '1.0.0' } : null,
      supported: true,
      error: null,
    },
  })),
}));

function plan(overrides: Partial<AdminPlanResponse> = {}): AdminPlanResponse {
  return {
    enforced: true,
    plan: PlanId.Trial,
    status: PlanStatus.Trialing,
    trial_started_at: '2026-01-01T00:00:00.000Z',
    expires_at: '2026-01-15T12:00:00.000Z',
    days_left: 9,
    trial_ending: false,
    can_edit: true,
    limits: PLAN_LIMITS,
    ...overrides,
  };
}

function resource(value: AdminPlanResponse | null, extra: Partial<PlanResource> = {}): PlanResource {
  return { plan: value, loading: false, failed: false, reload: vi.fn(), ...extra };
}

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  window.sessionStorage.clear();
  themeFamily.value = 'FOX';
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

async function render(node: ReactNode, value: PlanResource | null = null) {
  await act(async () =>
    root.render(
      <MemoryRouter>{value ? <PlanContext.Provider value={value}>{node}</PlanContext.Provider> : node}</MemoryRouter>,
    ),
  );
}

function buttonByText(text: string): HTMLButtonElement {
  const found = [...host.querySelectorAll('button')].find((button) => button.textContent?.trim().endsWith(text));
  if (!found) throw new Error(`Không thấy nút ${text}`);
  return found;
}

function linkByText(text: string): HTMLAnchorElement {
  const found = [...host.querySelectorAll('a')].find((link) => link.textContent?.includes(text));
  if (!found) throw new Error(`Không thấy link ${text}`);
  return found as HTMLAnchorElement;
}

function expectOpensListing(link: HTMLAnchorElement) {
  expect(link.getAttribute('href')).toBe(APP_LISTING_URL);
  expect(link.getAttribute('target')).toBe('_blank');
  expect(link.getAttribute('rel')).toContain('noopener');
  expect(link.getAttribute('rel')).toContain('noreferrer');
}

describe('PlanStatusBarHost', () => {
  it('không hiện gì khi billing tắt hoặc chưa có gói', async () => {
    await render(<PlanStatusBarHost />, resource(plan({ enforced: false })));
    expect(host.querySelector('[data-plan-bar]')).toBeNull();
    await render(<PlanStatusBarHost />);
    expect(host.querySelector('[data-plan-bar]')).toBeNull();
  });

  it('dùng thử: nội dung, vạch tiến độ, giá, link Đăng ký gói, thu gọn được trong phiên', async () => {
    await render(<PlanStatusBarHost />, resource(plan()));
    const bar = host.querySelector('[data-plan-bar="trial"]');
    expect(bar?.textContent).toContain('Dùng thử còn 9 ngày');
    expect(bar?.textContent).toContain('Đầy đủ tính năng');
    expect(bar?.textContent).toContain('129.000đ');
    expect(bar?.querySelector('[role="progressbar"]')).not.toBeNull();
    expectOpensListing(linkByText('Đăng ký gói'));
    await act(async () => (host.querySelector('[aria-label="Thu gọn thông báo"]') as HTMLButtonElement).click());
    expect(host.querySelector('[data-plan-bar]')).toBeNull();
    expect(window.sessionStorage.getItem('embedify.planBar.collapsed')).toBe('1');
  });

  it('đã thu gọn trong phiên thì thanh dùng thử không hiện lại', async () => {
    window.sessionStorage.setItem('embedify.planBar.collapsed', '1');
    await render(<PlanStatusBarHost />, resource(plan()));
    expect(host.querySelector('[data-plan-bar]')).toBeNull();
  });

  it('sắp hết: có vạch tiến độ, không thu gọn được, vẫn hiện dù đã thu gọn', async () => {
    window.sessionStorage.setItem('embedify.planBar.collapsed', '1');
    await render(<PlanStatusBarHost />, resource(plan({ trial_ending: true, days_left: 2 })));
    const bar = host.querySelector('[data-plan-bar="ending"]');
    expect(bar?.textContent).toContain('Còn 2 ngày dùng thử');
    expect(bar?.querySelector('[role="progressbar"]')).not.toBeNull();
    expect(host.querySelector('[aria-label="Thu gọn thông báo"]')).toBeNull();
    expectOpensListing(linkByText('Đăng ký gói'));
  });

  it('hết hạn: không có nút thu gọn, không có vạch tiến độ, link Đăng ký gói', async () => {
    await render(<PlanStatusBarHost />, resource(plan({ status: PlanStatus.TrialEnded, can_edit: false })));
    expect(host.querySelector('[data-plan-bar="ended"]')).not.toBeNull();
    expect(host.querySelector('[aria-label="Thu gọn thông báo"]')).toBeNull();
    expect(host.querySelector('[role="progressbar"]')).toBeNull();
    expectOpensListing(linkByText('Đăng ký gói'));
  });

  it('thanh toán lỗi: link Cập nhật thanh toán cùng địa chỉ, không hiện giá', async () => {
    await render(<PlanStatusBarHost />, resource(plan({ plan: PlanId.Paid, status: PlanStatus.PaymentFailed, can_edit: false })));
    const bar = host.querySelector('[data-plan-bar="payment_failed"]');
    expect(bar?.textContent).not.toContain('129.000đ');
    expectOpensListing(linkByText('Cập nhật thanh toán'));
  });

  it('không có thanh vượt giới hạn: gói trả phí đang chạy không hiện thanh', async () => {
    await render(<PlanStatusBarHost />, resource(plan({ plan: PlanId.Paid, status: PlanStatus.Active })));
    expect(host.querySelector('[data-plan-bar]')).toBeNull();
  });
});

describe('AppDrawer với gói dịch vụ', () => {
  const drawer = (value: AdminPlanResponse | null, collapsed = false) => (
    <AppDrawer appName="Embedify" shopName="Shop" collapsed={collapsed} plan={value} />
  );

  it('dưới tên shop hiện email đang đăng nhập; không có email thì chỉ hiện tên shop', async () => {
    await render(<AppDrawer appName="Embedify" shopName="TYT Kid" loginEmail="an@shop.vn" collapsed={false} plan={null} />);
    const shop = host.querySelector('[role="group"][aria-label="Shop TYT Kid"]');
    expect(shop?.textContent).toContain('TYT Kid');
    expect(shop?.querySelector('[data-login-email]')?.textContent).toBe('an@shop.vn');
    await render(drawer(null));
    expect(host.querySelector('[data-login-email]')).toBeNull();
  });

  it('không có nhóm Tài khoản khi billing tắt', async () => {
    await render(drawer(plan({ enforced: false })));
    expect(host.textContent).not.toContain('Gói dịch vụ');
    await render(drawer(null));
    expect(host.textContent).not.toContain('Gói dịch vụ');
  });

  it('có mục Gói dịch vụ và nhãn số ngày, không còn thẻ gói', async () => {
    await render(drawer(plan()));
    expect(host.textContent).toContain('Tài khoản');
    expect(host.textContent).toContain('Gói dịch vụ');
    expect(host.textContent).toContain('9 ngày');
    expect(host.querySelector('section[aria-label="Gói dịch vụ"]')).toBeNull();
    expect(host.textContent).not.toContain('Thanh toán 129k');
  });

  it('có mục Sự kiện dẫn tới trang sự kiện chi tiết; chỉ mục đúng được đánh dấu đang chọn', async () => {
    const at = async (url: string) =>
      act(async () =>
        root.render(
          <MemoryRouter key={url} initialEntries={[url]}>
            <AppDrawer appName="Embedify" shopName="Shop" collapsed={false} plan={null} />
          </MemoryRouter>,
        ),
      );
    const current = () => [...host.querySelectorAll('a[aria-current="page"]')].map((link) => link.textContent?.trim());
    await at('/dashboard/events');
    const link = [...host.querySelectorAll('a')].find((anchor) => anchor.textContent?.includes('Sự kiện'));
    expect(link?.getAttribute('href')).toBe('/dashboard/events');
    expect(current()).toEqual([expect.stringContaining('Sự kiện')]);
    await at('/dashboard');
    expect(current()).toEqual([expect.stringContaining('Tổng quan')]);
  });

  it('có mục FOX Theme nằm ngay trên Về Embedify, dẫn tới /fox-theme và được đánh dấu khi đang mở', async () => {
    await act(async () =>
      root.render(
        <MemoryRouter initialEntries={['/fox-theme']}>
          <AppDrawer appName="Embedify" shopName="Shop" collapsed={false} plan={null} />
        </MemoryRouter>,
      ),
    );
    const labels = [...host.querySelectorAll('a')].map((anchor) => anchor.textContent?.trim());
    const foxIndex = labels.findIndex((label) => label?.includes('FOX Theme'));
    expect(foxIndex).toBeGreaterThan(-1);
    expect(labels[foxIndex + 1]).toContain('Về Embedify');
    const fox = host.querySelectorAll('a')[foxIndex];
    expect(fox?.getAttribute('href')).toBe('/fox-theme');
    expect(fox?.getAttribute('aria-current')).toBe('page');
  });

  it('thu gọn thì ẩn nhãn, giữ icon có aria-label', async () => {
    await render(drawer(plan(), true));
    expect(host.textContent).not.toContain('9 ngày');
    expect(host.querySelector('a[aria-label="Gói dịch vụ"]')).not.toBeNull();
  });
});

describe('PlanPage', () => {
  it('hiện khung tải rồi lỗi có nút thử lại', async () => {
    await render(<PlanPage />, resource(null, { loading: true }));
    expect(host.querySelector('[aria-label="Đang tải gói dịch vụ"]')).not.toBeNull();
    const reload = vi.fn();
    await render(<PlanPage />, resource(null, { failed: true, reload }));
    expect(host.querySelector('[role="alert"]')).not.toBeNull();
    await act(async () => buttonByText('Thử lại').click());
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('đang dùng thử: một thẻ "Gói của bạn" với trạng thái, ngày hết hạn, giá, quyền lợi và link Đăng ký gói', async () => {
    await render(<PlanPage />, resource(plan()));
    const card = host.querySelector('section[aria-label="Gói của bạn"]');
    expect(card).not.toBeNull();
    expect(card?.textContent).toContain('Đang dùng thử');
    expect(card?.textContent).toContain('Còn 9 ngày · hết hạn 15/01/2026');
    expect(card?.textContent).toContain('129.000đ');
    expect(card?.querySelectorAll('li').length).toBeGreaterThanOrEqual(6);
    expect(card?.querySelectorAll('li').length).toBeLessThanOrEqual(8);
    expectOpensListing(linkByText('Đăng ký gói'));
  });

  it('thẻ Gói của bạn có khối chính sách đồng bộ giao diện nổi bật, ngoài danh sách quyền lợi', async () => {
    await render(<PlanPage />, resource(plan()));
    const card = host.querySelector('section[aria-label="Gói của bạn"]');
    const policy = card?.querySelector('section[aria-label="Chính sách đồng bộ giao diện"]');
    expect(policy?.textContent).toContain('Hỗ trợ đồng bộ item sản phẩm với giao diện hiện tại Anh/Chị đang dùng');
    expect(policy?.closest('li')).toBeNull();
    expect(card?.querySelectorAll('li').length).toBeLessThanOrEqual(8);
  });

  it('không còn thẻ gói, bảng so sánh hay nút chọn gói cũ', async () => {
    await render(<PlanPage />, resource(plan()));
    expect(host.querySelector('table')).toBeNull();
    expect(host.textContent).not.toMatch(/299|Tăng trưởng|ĐƯỢC CHỌN NHIỀU NHẤT|Chọn gói|nâng cấp|Nâng cấp/);
  });

  it('đang trả phí: có ngày gia hạn, không có nút thanh toán', async () => {
    await render(<PlanPage />, resource(plan({ plan: PlanId.Paid, status: PlanStatus.Active, days_left: 20, expires_at: '2026-02-01T00:00:00.000Z' })));
    const card = host.querySelector('section[aria-label="Gói của bạn"]');
    expect(card?.textContent).toContain('Đang trả phí');
    expect(card?.textContent).toContain('Gia hạn 01/02/2026');
    expect(card?.textContent).toContain('Gói Embedify');
    expect(card?.querySelector('button')).toBeNull();
  });

  it.each([
    [PlanStatus.TrialEnded, PlanId.Trial, 'Dùng thử đã kết thúc', 'Đăng ký gói'],
    [PlanStatus.PlanEnded, PlanId.Paid, 'Gói đã kết thúc', 'Đăng ký gói'],
    [PlanStatus.PaymentFailed, PlanId.Paid, 'Thanh toán lỗi', 'Cập nhật thanh toán'],
  ])('trạng thái %s: hiện nhãn và nút đúng', async (status, planId, label, button) => {
    await render(<PlanPage />, resource(plan({ plan: planId, status, can_edit: false, days_left: 0 })));
    expect(host.querySelector('section[aria-label="Gói của bạn"]')?.textContent).toContain(label);
    expectOpensListing(linkByText(button));
  });

  it('khối nhận diện theme: FOX tự khớp', async () => {
    await render(<PlanPage />, resource(plan()));
    const notice = host.querySelector('section[aria-label="Nhận diện theme"]');
    expect(notice?.textContent).toContain('theme FOX');
  });

  it('theme khác: đội ngũ cài đồng bộ sau khi thanh toán', async () => {
    themeFamily.value = 'Dawn';
    await render(<PlanPage />, resource(plan()));
    const notice = host.querySelector('section[aria-label="Nhận diện theme"]');
    expect(notice?.textContent).toContain('theme Dawn');
    expect(notice?.textContent).toContain('Đội ngũ sẽ cài đồng bộ loop cho theme này sau khi bạn thanh toán.');
  });
});

describe('Editor chỉ xem', () => {
  it('thanh trên hiện nhãn Chỉ xem và khoá nút Lưu dù có thay đổi', async () => {
    await render(
      <EditorTopBar
        title="Bài"
        subtitle="Bài viết"
        dirty
        saving={false}
        onSave={vi.fn()}
        onBack={vi.fn()}
        liveStorefrontUrl={null}
        haravanAdminEditUrl={null}
        readOnly
      />,
    );
    expect(host.textContent).toContain('Chỉ xem');
    expect(buttonByText('Lưu & xuất bản').disabled).toBe(true);
  });

  it('không có readOnly thì nút Lưu mở khi có thay đổi', async () => {
    await render(
      <EditorTopBar
        title="Bài"
        subtitle="Bài viết"
        dirty
        saving={false}
        onSave={vi.fn()}
        onBack={vi.fn()}
        liveStorefrontUrl={null}
        haravanAdminEditUrl={null}
      />,
    );
    expect(host.textContent).not.toContain('Chỉ xem');
    expect(buttonByText('Lưu & xuất bản').disabled).toBe(false);
  });

  it('danh sách block khoá Thêm block và nút xoá', async () => {
    const blocks = [
      {
        id: 'a',
        block_index: 0,
        title: null,
        position: 'end',
        product_ids: [],
        products_cache: [],
      },
    ] as unknown as Parameters<typeof BlockList>[0]['blocks'];
    await render(
      <BlockList
        blocks={blocks}
        activeBlockId="a"
        maxBlocks={10}
        saving={false}
        canSave={false}
        addBlockGate={null}
        haravanHasStaleWidget={false}
        readOnly
        onSelectBlock={vi.fn()}
        onDeleteBlock={vi.fn()}
        onAddBlock={vi.fn()}
        onSaveBeforeAdd={vi.fn()}
        onReviewBeforeAdd={vi.fn()}
        onCleanStaleWidget={vi.fn()}
      />,
    );
    expect(buttonByText('Thêm block').disabled).toBe(true);
    expect((host.querySelector('[aria-label="Xoá Block 1"]') as HTMLButtonElement).disabled).toBe(true);
  });

  it('danh sách block hiển thị 0 / 10 và mở Thêm block khi chưa đủ 10', async () => {
    await render(
      <BlockList
        blocks={[]}
        activeBlockId={null}
        maxBlocks={10}
        saving={false}
        canSave={false}
        addBlockGate={null}
        haravanHasStaleWidget={false}
        onSelectBlock={vi.fn()}
        onDeleteBlock={vi.fn()}
        onAddBlock={vi.fn()}
        onSaveBeforeAdd={vi.fn()}
        onReviewBeforeAdd={vi.fn()}
        onCleanStaleWidget={vi.fn()}
      />,
    );
    expect(host.textContent).toContain('0 / 10');
    expect(buttonByText('Thêm block').disabled).toBe(false);
  });
});
