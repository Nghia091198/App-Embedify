import type { Response } from 'express';
import type { HaravanRequest } from '../authMiddleware.js';

/** Legacy endpoint — bảng `haravan_profile_bindings` đã gỡ; giữ route để client cũ không 404. */
export async function bindSupabaseHandler(req: HaravanRequest, res: Response): Promise<void> {
  const orgId = req.haravanSession?.orgid;
  const supabaseUserId = typeof req.body?.supabase_user_id === 'string' ? req.body.supabase_user_id : '';
  if (!orgId || !supabaseUserId) {
    res.status(400).json({ error: 'missing_fields' });
    return;
  }
  res.json({ ok: true, deprecated: true });
}
