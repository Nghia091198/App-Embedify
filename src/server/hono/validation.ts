import type { Context, ValidationTargets } from 'hono';
import { ApiErrorCode } from '../../shared/constants/apiErrors.js';
import { logger } from '../lib/logger.js';
import { jsonError } from './errors.js';

interface ValidationIssue {
  path: PropertyKey[];
  code: string;
  message: string;
}

interface ValidationResult {
  success: boolean;
  target: keyof ValidationTargets;
  error?: { issues: readonly ValidationIssue[] };
}

/**
 * Hook cho zValidator: dữ liệu sai → log trường nào sai, vì sao (KHÔNG log giá trị — có thể là dữ liệu khách)
 * rồi trả 400 kèm danh sách lỗi. `code` mặc định: invalid_body (json) / bad_params (query, param…);
 * route public truyền mã cũ để giữ hợp đồng với shop đang chạy.
 * Dùng: `zValidator('json', schema, validationHook)` hoặc `zValidator('query', schema, validationHookWith(code))`.
 */
export function validationHookWith(code?: ApiErrorCode) {
  return (result: ValidationResult, c: Context) => {
    if (result.success) return undefined;
    const issues = (result.error?.issues ?? []).map((issue) => ({
      path: issue.path.map(String).join('.'),
      code: issue.code,
      message: issue.message,
    }));
    logger.warn('validation failed', { target: result.target, issues });
    const errorCode = code ?? (result.target === 'json' ? ApiErrorCode.InvalidBody : ApiErrorCode.BadParams);
    return jsonError(c, errorCode, { issues });
  };
}

export const validationHook = validationHookWith();
