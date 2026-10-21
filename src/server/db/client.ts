import { createClient, type SupabaseClient, type SupabaseClientOptions } from '@supabase/supabase-js';
import ws from 'ws';

/**
 * Supabase cho SERVER (service role). Chỉ đọc process.env — vite.config / entry server nạp .env vào đây.
 * Client trình duyệt không truy cập Supabase trực tiếp (mọi dữ liệu đi qua /api/*).
 */

type RealtimeTransport = NonNullable<NonNullable<SupabaseClientOptions<'public'>['realtime']>['transport']>;

function supabaseUrl(): string {
  return process.env.SUPABASE_URL?.trim() || process.env.VITE_SUPABASE_URL?.trim() || '';
}

/** Node < 22 không có `globalThis.WebSocket` — Realtime của supabase-js cần package `ws`. */
function realtimeOptions(): Pick<SupabaseClientOptions<'public'>, 'realtime'> {
  const hasNativeWebSocket = typeof (globalThis as { WebSocket?: unknown }).WebSocket === 'function';
  return hasNativeWebSocket ? {} : { realtime: { transport: ws as unknown as RealtimeTransport } };
}

let adminClient: SupabaseClient | null = null;
let adminClientKey = '';

/** Client service-role dùng chung cho cả process (tạo 1 lần, tạo lại nếu URL/key đổi). */
export function getSupabaseAdmin(): SupabaseClient {
  const url = supabaseUrl();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url) throw new Error('SUPABASE_URL not set');
  if (!serviceKey) throw new Error('SUPABASE_SERVICE_ROLE_KEY not set');

  const cacheKey = `${url}|${serviceKey}`;
  if (!adminClient || adminClientKey !== cacheKey) {
    adminClient = createClient(url, serviceKey, {
      auth: { persistSession: false },
      ...realtimeOptions(),
    });
    adminClientKey = cacheKey;
  }
  return adminClient;
}
