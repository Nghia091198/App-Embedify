import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listBlocksForContent: vi.fn(),
  replaceBlocksForContent: vi.fn(),
  getWidgetConfigParsed: vi.fn(),
  fetchProductSnapshotsByIdsWithRetry: vi.fn(),
  pushWidgetBlocksToHaravanBody: vi.fn(),
  insertBlockHistoryEvents: vi.fn(),
  hydrateProductsCache: vi.fn(),
  getEntitlements: vi.fn(),
}));

vi.mock('@/server/db/widgetBlocks.js', () => ({
  listBlocksForContent: mocks.listBlocksForContent,
  replaceBlocksForContent: mocks.replaceBlocksForContent,
}));
vi.mock('@/server/db/widgetConfig.js', () => ({ getWidgetConfigParsed: mocks.getWidgetConfigParsed }));
vi.mock('@/server/billing/entitlements.js', () => ({ getEntitlements: mocks.getEntitlements }));
vi.mock('@/server/haravan/services/products.js', () => ({
  fetchProductSnapshotsByIdsWithRetry: mocks.fetchProductSnapshotsByIdsWithRetry,
}));
vi.mock('@/server/haravan/services/widgetBody.js', () => ({
  pushWidgetBlocksToHaravanBody: mocks.pushWidgetBlocksToHaravanBody,
}));
vi.mock('@/server/db/widgetBlockHistory.js', () => ({ insertBlockHistoryEvents: mocks.insertBlockHistoryEvents }));
vi.mock('@/server/widget/blocks/hydrateBlocksCache.js', () => ({ hydrateProductsCache: mocks.hydrateProductsCache }));
vi.mock('@/server/widget/renderFlags.js', () => ({ publicFlags: () => ({}) }));
vi.mock('@/server/lib/logger.js', () => ({
  logger: Object.assign(vi.fn(), { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), child: vi.fn() }),
}));

import { saveContentBlocks } from '@/server/widget/blocks/saveContentBlocks';
import { PLAN_LIMITS, PlanId, PlanStatus } from '@/shared/constants/plans';
import { WIDGET_DEFAULTS } from '@/shared/constants/widgetDefaults';

const SHOP = { orgId: 'org1', token: 'tok', session: { user_sub: 's', user_name: null, user_email: null, shop_info: null } } as never;
const ORIGIN = { origin: 'https://app.example.com', source: 'env' } as const;
const CONTENT = { type: 'product', id: '555' } as never;

const enforcedEntitlements = (overrides: Record<string, unknown> = {}) => ({
  enforced: true,
  plan: PlanId.Trial,
  status: PlanStatus.Trialing,
  trialStartedAt: null,
  expiresAt: null,
  daysLeft: 9,
  trialEnding: false,
  canEdit: true,
  limits: PLAN_LIMITS,
  ...overrides,
});

const BILLING_OFF = {
  enforced: false,
  plan: null,
  status: PlanStatus.Unlimited,
  trialStartedAt: null,
  expiresAt: null,
  daysLeft: null,
  trialEnding: false,
  canEdit: true,
  limits: null,
};

const ids = (count: number) => Array.from({ length: count }, (_, i) => String(i + 1));
const stored = (productCount: number, index = 0) => ({
  id: `b${index}`,
  org_id: 'org1',
  content_type: 'product',
  content_id: '555',
  block_index: index,
  title: null,
  position: 'end',
  display_type: 'grid',
  grid_desktop_cols: 4,
  grid_mobile_cols: 2,
  grid_gap_px: 12,
  slider_desktop_count: 4,
  slider_mobile_count: 1.5,
  product_ids: ids(productCount),
  products_cache: [],
  created_at: '',
  updated_at: '',
});

function save(blocks: unknown[]) {
  return saveContentBlocks({
    shop: SHOP,
    content: CONTENT,
    body: { content_title: 'T', content_thumbnail: '', blocks } as never,
    appOrigin: ORIGIN,
  });
}

function setupHappyPath(): void {
  mocks.getWidgetConfigParsed.mockResolvedValue({
    max_blocks_per_content: WIDGET_DEFAULTS.MAX_BLOCKS_PER_CONTENT,
    max_products_per_block: WIDGET_DEFAULTS.MAX_PRODUCTS_PER_BLOCK,
  });
  mocks.listBlocksForContent.mockResolvedValue([]);
  mocks.fetchProductSnapshotsByIdsWithRetry.mockResolvedValue([]);
  mocks.replaceBlocksForContent.mockImplementation(async () => [stored(1)]);
  mocks.hydrateProductsCache.mockImplementation(async (_t: string, _o: string, blocks: unknown[]) => blocks);
  mocks.pushWidgetBlocksToHaravanBody.mockResolvedValue({ ok: true });
  mocks.insertBlockHistoryEvents.mockResolvedValue(undefined);
}

describe('saveContentBlocks: khoá chỉnh sửa', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupHappyPath();
  });

  it('hết dùng thử / gói kết thúc / thanh toán lỗi → plan_locked, chưa đọc cấu hình hay ghi gì, kể cả khi xoá hết block', async () => {
    for (const status of [PlanStatus.TrialEnded, PlanStatus.PlanEnded, PlanStatus.PaymentFailed]) {
      mocks.getEntitlements.mockResolvedValue(enforcedEntitlements({ status, canEdit: false }));
      expect(await save([{ product_ids: ['1'] }])).toEqual({ kind: 'rejected', code: 'plan_locked' });
      expect(await save([])).toEqual({ kind: 'rejected', code: 'plan_locked' });
    }
    expect(mocks.getWidgetConfigParsed).not.toHaveBeenCalled();
    expect(mocks.replaceBlocksForContent).not.toHaveBeenCalled();
    expect(mocks.pushWidgetBlocksToHaravanBody).not.toHaveBeenCalled();
  });

  it('còn quyền chỉnh sửa: xoá hết block của nội dung được phép', async () => {
    mocks.getEntitlements.mockResolvedValue(enforcedEntitlements());
    mocks.listBlocksForContent.mockResolvedValue([stored(1)]);
    mocks.replaceBlocksForContent.mockResolvedValue([]);
    expect(await save([])).toMatchObject({ kind: 'ok' });
  });
});

describe.each([
  ['dùng thử', enforcedEntitlements()],
  ['gói trả phí', enforcedEntitlements({ plan: PlanId.Paid, status: PlanStatus.Active })],
  ['billing tắt', BILLING_OFF],
])('saveContentBlocks: một bộ giới hạn 10 block / 15 sản phẩm (%s)', (_name, entitlements) => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupHappyPath();
    mocks.getEntitlements.mockResolvedValue(entitlements);
  });

  it('10 block, mỗi block 15 sản phẩm → lưu được', async () => {
    const tenBlocks = Array.from({ length: 10 }, () => ({ product_ids: ids(15) }));
    expect(await save(tenBlocks)).toMatchObject({ kind: 'ok' });
    expect(mocks.replaceBlocksForContent).toHaveBeenCalledTimes(1);
  });

  it('block thứ 11 → too_many_blocks, không ghi gì', async () => {
    const elevenBlocks = Array.from({ length: 11 }, () => ({ product_ids: ['1'] }));
    expect(await save(elevenBlocks)).toEqual({ kind: 'rejected', code: 'too_many_blocks' });
    expect(mocks.replaceBlocksForContent).not.toHaveBeenCalled();
  });

  it('sản phẩm thứ 16 trong một block → too_many_products, không ghi gì', async () => {
    expect(await save([{ product_ids: ids(16) }])).toEqual({ kind: 'rejected', code: 'too_many_products' });
    expect(mocks.replaceBlocksForContent).not.toHaveBeenCalled();
  });

  it('nội dung mới không bị chặn theo số nội dung có block', async () => {
    expect(await save([{ product_ids: ['1'] }])).toMatchObject({ kind: 'ok' });
  });

  it('đọc block cũ lỗi vẫn bị bỏ qua như trước, block cũ chỉ đọc một lần', async () => {
    mocks.listBlocksForContent.mockRejectedValue(new Error('db'));
    expect(await save([{ product_ids: ['1'] }])).toMatchObject({ kind: 'ok' });
    expect(mocks.listBlocksForContent).toHaveBeenCalledTimes(1);
  });
});

describe('saveContentBlocks: giới hạn đọc từ cấu hình chung', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupHappyPath();
    mocks.getEntitlements.mockResolvedValue(BILLING_OFF);
  });

  it('cấu hình max_* được dùng làm giới hạn (mặc định lấy từ PLAN_LIMITS)', async () => {
    expect(WIDGET_DEFAULTS.MAX_BLOCKS_PER_CONTENT).toBe(PLAN_LIMITS.blocksPerContent);
    expect(WIDGET_DEFAULTS.MAX_PRODUCTS_PER_BLOCK).toBe(PLAN_LIMITS.productsPerBlock);
    mocks.getWidgetConfigParsed.mockResolvedValue({ max_blocks_per_content: 2, max_products_per_block: 3 });
    expect(await save([{}, {}, {}])).toEqual({ kind: 'rejected', code: 'too_many_blocks' });
    expect(await save([{ product_ids: ids(4) }])).toEqual({ kind: 'rejected', code: 'too_many_products' });
  });
});
