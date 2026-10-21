import { EMBED_PUBLIC_PATH } from '../../../shared/constants/embedContract.js';
import { createOmniClient } from '../api/client.js';

/** ScriptTag nạp widget-snippet.js lên storefront của shop. */

/** Script cũ các bản trước từng cài — vẫn phải gỡ khi cài lại để không chạy 2 listener. */
const LEGACY_SCRIPT_PATHS = ['/widget-embed-resize.js'];
const SCRIPT_TAG_LIST_LIMIT = 250;

export async function createScriptTag(accessToken: string, src: string): Promise<boolean> {
  const r = await createOmniClient(accessToken).scriptTags.create({ event: 'onload', src, display_scope: 'all' });
  if (!r.ok) return false;
  const envelope = r.envelope as { error?: unknown } | null;
  return r.data != null || envelope?.error === false;
}

/**
 * Gỡ mọi ScriptTag của app (snippet hiện tại + script cũ), kể cả URL có query `?v=...` từ bản trước.
 * Trả về số tag đã xoá.
 */
export async function purgeWidgetScriptTags(accessToken: string, appOrigin: string): Promise<number> {
  const root = appOrigin.replace(/\/$/, '');
  const ownedPrefixes = [EMBED_PUBLIC_PATH.SNIPPET, ...LEGACY_SCRIPT_PATHS].map((p) => `${root}${p}`);

  const omni = createOmniClient(accessToken);
  const listed = await omni.scriptTags.list({ limit: SCRIPT_TAG_LIST_LIMIT });
  const ours = (listed.ok && listed.data ? listed.data : []).filter((t) =>
    ownedPrefixes.some((prefix) => String(t.src ?? '').startsWith(prefix)),
  );

  let deleted = 0;
  for (const tag of ours) {
    if ((await omni.scriptTags.delete(tag.id)).ok) deleted += 1;
  }
  return deleted;
}
