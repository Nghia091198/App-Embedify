import type { Context, ValidationTargets } from 'hono';
import { ApiErrorCode } from '../../shared/constants/apiErrors.js';
import { logger } from '../lib/logger.js';
import type { AppEnv } from './env.js';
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
 * rồi trả 400 kèm danh sách lỗi. Dùng: `zValidator('json', schema, validationHook)`.
 */
export function validationHook(result: ValidationResult, c: Context<AppEnv>) {
  if (result.success) return undefined;
  const issues = (result.error?.issues ?? []).map((issue) => ({
    path: issue.path.map(String).join('.'),
    code: issue.code,
    message: issue.message,
  }));
  logger.warn('validation failed', { target: result.target, issues });
  return jsonError(c, result.target === 'json' ? ApiErrorCode.InvalidBody : ApiErrorCode.BadParams, { issues });
}
