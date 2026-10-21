import { timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import { apiMonitor } from './lib/http/apiMonitor.js';
import { sendError } from './lib/http/sendError.js';
import { ApiErrorCode } from '../shared/constants/apiErrors.js';

/**
 * GET /api/internal/api-stats — xem API outbound đang chạy + thống kê theo endpoint.
 *
 * Bảo vệ bằng ENV `INTERNAL_STATS_TOKEN`:
 *  - không set  → route trả 404 (tắt hoàn toàn)
 *  - có set     → bắt buộc header `x-internal-token: <token>`
 *
 * Thêm `?reset=1` để xoá thống kê.
 */
function tokenMatches(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function apiStatsHandler(req: Request, res: Response): void {
  const expected = process.env.INTERNAL_STATS_TOKEN?.trim();
  if (!expected) {
    res.status(404).end();
    return;
  }
  const given = req.header('x-internal-token') ?? '';
  if (!tokenMatches(given, expected)) {
    sendError(res, ApiErrorCode.Unauthorized);
    return;
  }
  const snap = apiMonitor.snapshot();
  if (req.query.reset === '1') apiMonitor.reset();
  res.setHeader('Cache-Control', 'no-store');
  res.json(snap);
}
