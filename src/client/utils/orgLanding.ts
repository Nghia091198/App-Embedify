import { LOGGED_OUT_PARAM, LOGGED_OUT_VALUE, ORG_QUERY_PARAM } from '@/shared/constants/orgSession';

const ORG_SWITCH_ATTEMPT_KEY = 'embedify.orgSwitch.attempted';
const ORG_SWITCH_DECLINED_KEY = 'embedify.orgSwitch.declined';

export interface OrgSwitchMemory {
  attempted: string | null;
  declined: string | null;
}

export const OrgLandingKind = {
  Ready: 'ready',
  Reauthorize: 'reauthorize',
  Mismatch: 'mismatch',
} as const;

export type OrgLanding =
  | { kind: typeof OrgLandingKind.Ready }
  | { kind: typeof OrgLandingKind.Reauthorize; requestedOrg: string }
  | { kind: typeof OrgLandingKind.Mismatch; requestedOrg: string };

export function requestedOrgOf(search: string): string | null {
  const org = new URLSearchParams(search).get(ORG_QUERY_PARAM)?.trim();
  return org || null;
}

/**
 * Haravan mở app kèm `?orgid=` của shop đang đứng; cookie session có thể vẫn là shop khác (mở app từ shop B trước đó).
 * Lệch lần đầu → cấp quyền lại cho đúng shop; đã thử mà vẫn lệch (tài khoản không có quyền shop đó) → hỏi người dùng, không lặp vô hạn.
 */
export function resolveOrgLanding(search: string, currentOrg: string | null, memory: OrgSwitchMemory): OrgLanding {
  const requestedOrg = requestedOrgOf(search);
  if (!requestedOrg || requestedOrg === currentOrg || requestedOrg === memory.declined) return { kind: OrgLandingKind.Ready };
  if (memory.attempted === requestedOrg) return { kind: OrgLandingKind.Mismatch, requestedOrg };
  return { kind: OrgLandingKind.Reauthorize, requestedOrg };
}

export function landedOnRequestedOrg(search: string, currentOrg: string | null): boolean {
  const requestedOrg = requestedOrgOf(search);
  return !requestedOrg || requestedOrg === currentOrg;
}

export function isLoggedOutLanding(search: string): boolean {
  return new URLSearchParams(search).get(LOGGED_OUT_PARAM) === LOGGED_OUT_VALUE;
}

function readSession(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSession(key: string, value: string | null): void {
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, value);
  } catch {
    return;
  }
}

export function readOrgSwitchMemory(): OrgSwitchMemory {
  return { attempted: readSession(ORG_SWITCH_ATTEMPT_KEY), declined: readSession(ORG_SWITCH_DECLINED_KEY) };
}

export function rememberOrgSwitchAttempt(orgId: string): void {
  writeSession(ORG_SWITCH_ATTEMPT_KEY, orgId);
}

export function rememberOrgSwitchDeclined(orgId: string): void {
  writeSession(ORG_SWITCH_DECLINED_KEY, orgId);
}

export function clearOrgSwitchMemory(): void {
  writeSession(ORG_SWITCH_ATTEMPT_KEY, null);
  writeSession(ORG_SWITCH_DECLINED_KEY, null);
}
