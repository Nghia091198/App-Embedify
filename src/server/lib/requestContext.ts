import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

/**
 * Ngữ cảnh của 1 request HTTP vào server. Mọi log / API call phát sinh trong request
 * sẽ tự gắn `request_id` + `org_id` mà không cần truyền tay qua từng hàm.
 */
export interface RequestContext {
  requestId: string;
  /** W3C trace-id (32 hex) — nối log của app với proxy / dịch vụ khác cùng một trace. */
  traceId?: string;
  method?: string;
  /** Mẫu route (vd. `/api/admin/blocks/:contentType/:contentId`) — gom log theo endpoint được. */
  route?: string;
  orgId?: string | null;
}

const storage = new AsyncLocalStorage<RequestContext>();

export function runWithRequestContext<T>(ctx: RequestContext, fn: () => T): T {
  return storage.run(ctx, fn);
}

export function getRequestContext(): RequestContext | undefined {
  return storage.getStore();
}

/** Gọi sau khi xác thực xong (vd. trong loadHaravanSession) để các log sau đó có org_id. */
export function setRequestOrgId(orgId: string | null | undefined): void {
  const store = storage.getStore();
  if (store && orgId) store.orgId = orgId;
}

const SAFE_REQUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;

/** Dùng lại `x-request-id` từ proxy/nginx nếu hợp lệ, ngược lại tạo mới. */
export function resolveRequestId(incoming: string | string[] | undefined): string {
  const v = Array.isArray(incoming) ? incoming[0] : incoming;
  if (v && SAFE_REQUEST_ID.test(v)) return v;
  return randomUUID();
}
