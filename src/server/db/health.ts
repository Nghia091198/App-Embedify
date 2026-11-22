import { getSupabaseAdmin } from './client.js';

const PING_TIMEOUT_MS = 5_000;

export type DatabasePing = { ok: true; ms: number } | { ok: false; ms: number; error: string };

/** Truy vấn nhẹ nhất (đếm, không lấy dòng) để xác nhận URL + key Supabase dùng được. Không throw. */
export async function pingDatabase(): Promise<DatabasePing> {
  const startedAt = performance.now();
  const elapsed = () => Math.round(performance.now() - startedAt);
  try {
    const query = getSupabaseAdmin().from('haravan_sessions').select('id', { count: 'exact', head: true }).limit(1);
    const timeout = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error(`timeout ${PING_TIMEOUT_MS}ms`)), PING_TIMEOUT_MS).unref();
    });
    const { error } = await Promise.race([query, timeout]);
    if (error) return { ok: false, ms: elapsed(), error: error.message };
    return { ok: true, ms: elapsed() };
  } catch (err) {
    return { ok: false, ms: elapsed(), error: err instanceof Error ? err.message : String(err) };
  }
}
