import type { Response } from 'express';
import { API_ERROR_STATUS, type ApiErrorCode } from '../../../shared/constants/apiErrors.js';

/** Trả lỗi chuẩn `{ error: code, ...extra }` với status gắn sẵn theo mã. */
export function sendError(res: Response, code: ApiErrorCode, extra?: Record<string, unknown>): void {
  res.status(API_ERROR_STATUS[code]).json({ error: code, ...extra });
}
