import { hasHaravanSessionForOrg } from '../../db/sessionStore.js';

const INSTALLED_TTL_MS = 5 * 60 * 1000;
const NOT_INSTALLED_TTL_MS = 60 * 1000;
const MAX_CACHED_ORGS = 5_000;

interface CachedOrg {
  at: number;
  installed: boolean;
}

export interface InstalledOrgChecker {
  isInstalled(orgId: string): Promise<boolean>;
}

interface InstalledOrgCheckerOptions {
  lookup: (orgId: string) => Promise<boolean>;
  now?: () => number;
}

export function createInstalledOrgChecker({ lookup, now = Date.now }: InstalledOrgCheckerOptions): InstalledOrgChecker {
  const cache = new Map<string, CachedOrg>();

  return {
    async isInstalled(orgId) {
      const hit = cache.get(orgId);
      const at = now();
      if (hit && at - hit.at < (hit.installed ? INSTALLED_TTL_MS : NOT_INSTALLED_TTL_MS)) return hit.installed;
      const installed = await lookup(orgId);
      cache.delete(orgId);
      if (cache.size >= MAX_CACHED_ORGS) {
        const oldest = cache.keys().next();
        if (!oldest.done) cache.delete(oldest.value);
      }
      cache.set(orgId, { at, installed });
      return installed;
    },
  };
}

export const installedOrgs = createInstalledOrgChecker({ lookup: (orgId) => hasHaravanSessionForOrg(orgId) });
