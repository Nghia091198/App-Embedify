/**
 * WHITELIST BILLING — org trong danh sách này dùng đầy đủ tính năng, không bao giờ phải trả phí,
 * kể cả khi bật WIDGET_DEFAULTS.BILLING_ENABLED.
 *
 * Hai nguồn, gộp lại:
 *   1. BILLING_WHITELIST bên dưới — shop cố định (nội bộ, đối tác lâu dài); sửa code + deploy.
 *   2. ENV `BILLING_WHITELIST_ORG_IDS` — danh sách orgId cách nhau bởi dấu phẩy; chỉ cần khởi động lại server.
 */

const BILLING_WHITELIST = [
  { orgId: '200000883969', note: 'Shop nội bộ' },
] as const satisfies readonly { orgId: string; note: string }[];

const ENV_KEY = 'BILLING_WHITELIST_ORG_IDS';
const ORG_ID_RE = /^\d{1,20}$/;

/** orgId hợp lệ trong ENV; giá trị gõ sai bị bỏ qua để không khớp nhầm shop khác. */
function orgIdsFromEnv(): string[] {
  return (process.env[ENV_KEY] ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter((id) => ORG_ID_RE.test(id));
}

export function isBillingWhitelisted(orgId: string | null | undefined): boolean {
  const id = String(orgId ?? '').trim();
  if (!ORG_ID_RE.test(id)) return false;
  return BILLING_WHITELIST.some((entry) => entry.orgId === id) || orgIdsFromEnv().includes(id);
}
