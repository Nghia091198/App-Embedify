const ENV = {
  Url: 'OPS_HUB_URL',
  AppId: 'OPS_HUB_APP_ID',
  Secret: 'OPS_HUB_SECRET',
} as const;

const OPTIONAL_ENV = {
  AppVersion: 'APP_VERSION',
  AdminAppPath: 'OPS_HUB_ADMIN_APP_PATH',
} as const;

const DEFAULT_ADMIN_APP_PATH = '/admin/apps';
const DEFAULT_APP_VERSION = 'unknown';

export interface OpsHubConfig {
  enabled: boolean;
  url: string;
  appId: string;
  secret: string;
  appVersion: string;
  adminAppPath: string;
}

function read(key: string): string {
  return (process.env[key] ?? '').trim();
}

export function getOpsHubConfig(): OpsHubConfig {
  const url = read(ENV.Url).replace(/\/+$/, '');
  const appId = read(ENV.AppId);
  const secret = read(ENV.Secret);
  const adminAppPath = read(OPTIONAL_ENV.AdminAppPath) || DEFAULT_ADMIN_APP_PATH;
  return {
    enabled: Boolean(url && appId && secret),
    url,
    appId,
    secret,
    appVersion: read(OPTIONAL_ENV.AppVersion) || DEFAULT_APP_VERSION,
    adminAppPath: adminAppPath.startsWith('/') ? adminAppPath : `/${adminAppPath}`,
  };
}

export function missingOpsHubEnv(): string[] {
  return Object.values(ENV).filter((key) => read(key) === '');
}
