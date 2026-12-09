/**
 * Mã lỗi API trả cho client: `{ "error": "<code>" }`. Client hiển thị / log nguyên văn — đổi giá trị = đổi hợp đồng API.
 * Mỗi mã gắn sẵn HTTP status trong API_ERROR_STATUS → server không thể trả nhầm status.
 */
export const ApiErrorCode = {
  Unauthorized: 'unauthorized',
  NoOrg: 'no_org',
  NotFound: 'not_found',
  MissingParams: 'missing_params',
  BadParams: 'bad_params',
  InvalidBody: 'invalid_body',
  MissingIds: 'missing_ids',
  MissingVariantId: 'missing_variant_id',
  BlogIdRequired: 'blog_id_required',
  TooManyBlocks: 'too_many_blocks',
  TooManyProducts: 'too_many_products',
  PlanLocked: 'plan_locked',
  ShopDomainNotFound: 'shop_domain_not_found',
  SessionError: 'session_error',
  OrgMismatch: 'org_mismatch',
  InternalError: 'internal_error',
  AppOriginMissing: 'app_origin_missing',
  ProxyFailed: 'proxy_failed',
  ServiceUnavailable: 'service_unavailable',
  PayloadTooLarge: 'payload_too_large',
  RateLimited: 'rate_limited',
} as const;

export type ApiErrorCode = (typeof ApiErrorCode)[keyof typeof ApiErrorCode];

export const API_ERROR_STATUS: Record<ApiErrorCode, number> = {
  [ApiErrorCode.Unauthorized]: 401,
  [ApiErrorCode.NoOrg]: 403,
  [ApiErrorCode.NotFound]: 404,
  [ApiErrorCode.MissingParams]: 400,
  [ApiErrorCode.BadParams]: 400,
  [ApiErrorCode.InvalidBody]: 400,
  [ApiErrorCode.MissingIds]: 400,
  [ApiErrorCode.MissingVariantId]: 400,
  [ApiErrorCode.BlogIdRequired]: 400,
  [ApiErrorCode.TooManyBlocks]: 400,
  [ApiErrorCode.TooManyProducts]: 400,
  [ApiErrorCode.PlanLocked]: 403,
  [ApiErrorCode.ShopDomainNotFound]: 400,
  [ApiErrorCode.SessionError]: 500,
  [ApiErrorCode.OrgMismatch]: 409,
  [ApiErrorCode.InternalError]: 500,
  [ApiErrorCode.AppOriginMissing]: 500,
  [ApiErrorCode.ProxyFailed]: 502,
  [ApiErrorCode.ServiceUnavailable]: 503,
  [ApiErrorCode.PayloadTooLarge]: 413,
  [ApiErrorCode.RateLimited]: 429,
};
