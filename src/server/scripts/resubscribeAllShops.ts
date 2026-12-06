/**
 * Chạy 1 lần khi đặt ENV BILLING_ENABLED=true để subscribe topic billing cho mọi shop active.
 *
 *   npx tsx src/server/scripts/resubscribeAllShops.ts
 */
import { getSupabaseAdmin } from '../db/client.js';
import { subscribeWebhook } from '../haravan/webhook/subscribeApi.js';

async function main(): Promise<void> {
  const admin = getSupabaseAdmin();
  const { data: sessions, error } = await admin
    .from('haravan_sessions')
    .select('orgid, access_token, orgname')
    .order('updated_at', { ascending: false });

  if (error) {
    console.error('DB error:', error);
    process.exit(1);
  }

  const seen = new Set<string>();
  const unique = (sessions ?? []).filter((s) => {
    const orgid = s.orgid as string | null;
    if (!orgid || seen.has(orgid)) return false;
    seen.add(orgid);
    return Boolean(s.access_token);
  });

  console.log(`Found ${unique.length} unique shops. Re-subscribing...`);

  let ok = 0;
  let fail = 0;
  for (const s of unique) {
    const orgid = String(s.orgid);
    try {
      const result = await subscribeWebhook(String(s.access_token));
      if (result) {
        ok += 1;
        console.log(`✓ ${orgid} (${String(s.orgname ?? '')})`);
      } else {
        fail += 1;
        console.warn(`✗ ${orgid} — subscribe returned false (token expired?)`);
      }
    } catch (err) {
      fail += 1;
      console.error(`✗ ${orgid} — error:`, err);
    }
    await new Promise((r) => setTimeout(r, 300));
  }

  console.log(`\nDone: ${ok} OK, ${fail} failed`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
